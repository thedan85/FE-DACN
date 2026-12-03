import { afterEach, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/client";

import {
	acceptRefund,
	completeOrder,
	confirmStaffPayment,
	listStaffOrders,
	rejectRefund,
	simulateStaffPayment,
	shipStaffOrder,
	updateStaffOrderStatus,
} from "./staff-orders.api";

it("simulates payment through the authenticated staff API", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const result = { payment: "CONFIRMED", shipment: "CREATED", ghnOrderCode: "GHN1", message: "Shipment booked" };
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 200, message: "OK", data: result })));
	vi.stubGlobal("fetch", fetch);
	expect(await simulateStaffPayment("ORD /1")).toEqual(result);
	const [url, init] = fetch.mock.calls[0];
	expect(String(url)).toBe("http://localhost:8080/api/v1/staff/orders/ORD%20%2F1/payment/simulate");
	expect(init.method).toBe("POST");
	expect(init.headers.get("Authorization")).toBe("Bearer test-token");
});

it("rejects malformed simulation responses", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: { payment: "CONFIRMED", shipment: "UNKNOWN" },
	}))));
	await expect(simulateStaffPayment("ORD_1")).rejects.toBeInstanceOf(ApiError);
});

vi.mock("@/features/auth/session", () => ({
	getAuthHeaders: () => ({ Authorization: "Bearer test-token" }),
}));

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

it("lists the staff queue with page, size, status, and search", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const page = { content: [], page: 0, size: 20, totalElements: 34, totalPages: 2 };
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: page,
	})));
	vi.stubGlobal("fetch", fetch);

	const result = await listStaffOrders({
		page: 0, size: 20, status: "PENDING", q: "ORD 1",
	});

	expect(result).toEqual(page);
	expect(fetch).toHaveBeenCalledTimes(1);
	expect(String(fetch.mock.calls[0][0])).toContain("staff/orders?page=0&size=20&status=PENDING&q=ORD+1");
});

it("omits absent filters", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const page = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 };
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: page,
	})));
	vi.stubGlobal("fetch", fetch);

	await listStaffOrders({ page: 0, size: 20 });

	expect(String(fetch.mock.calls[0][0])).toBe("http://localhost:8080/api/v1/staff/orders?page=0&size=20");
});

it("confirms a payment and keeps only the status", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const payment = {
		paymentId: "PAY_1",
		orderId: "ORD_1",
		method: "VIETQR",
		status: "REFUND_REQUIRED",
		amount: 150000,
		transactionId: "TXN_1",
		paidAt: "2026-11-13T00:00:00Z",
		createdAt: "2026-11-12T00:00:00Z",
		updatedAt: "2026-11-13T00:00:00Z",
	};
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: payment,
	})));
	vi.stubGlobal("fetch", fetch);

	const result = await confirmStaffPayment("ORD_1");

	expect(result).toEqual({ status: "REFUND_REQUIRED" });
	const [url, init] = fetch.mock.calls[0];
	expect(String(url)).toBe("http://localhost:8080/api/v1/staff/orders/ORD_1/payment/confirm");
	expect(init.method).toBe("POST");
});

it("rejects a malformed confirm response", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: { status: "NOPE" },
	})));
	vi.stubGlobal("fetch", fetch);

	await expect(confirmStaffPayment("ORD_1")).rejects.toBeInstanceOf(ApiError);
});

const bookedOrder = {
	orderId: "ORD_1",
	customerId: "CUS_1",
	customerName: "Jane",
	status: "CONFIRMED",
	total: 100000,
	address: "12 Le Loi",
	recipientName: "Jane",
	phone: "0900000000",
	shippingProvince: "Hồ Chí Minh",
	shippingWard: "Phường Sài Gòn",
	ghnOrderCode: "GHN123",
	items: [],
	createdAt: "2026-11-15T00:00:00Z",
	updatedAt: "2026-11-15T00:00:00Z",
	payment: {
		method: "COD",
		status: "PENDING",
		transactionId: null,
		paidAt: null,
	},
};

it("books GHN with the stored address and returns the confirmed order", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: bookedOrder,
	})));
	vi.stubGlobal("fetch", fetch);

	const result = await shipStaffOrder("ORD /1");

	expect(result.ghnOrderCode).toBe("GHN123");
	expect(result.status).toBe("CONFIRMED");
	const [url, init] = fetch.mock.calls[0];
	expect(String(url)).toBe("http://localhost:8080/api/v1/staff/orders/ORD%20%2F1/ship");
	expect(init.method).toBe("POST");
	expect(init.body).toBeUndefined();
	expect(init.headers.get("Authorization")).toBe("Bearer test-token");
});

it("sends address corrections as names in the ship body", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: bookedOrder,
	})));
	vi.stubGlobal("fetch", fetch);

	await shipStaffOrder("ORD_1", {
		address: "12 Le Loi", province: "Hồ Chí Minh", ward: "Phường Sài Gòn",
	});

	expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
		address: "12 Le Loi", province: "Hồ Chí Minh", ward: "Phường Sài Gòn",
	});
});

it("does not treat an order without a GHN code as a successful booking", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: { ...bookedOrder, ghnOrderCode: null },
	}))));

	await expect(shipStaffOrder("ORD_1")).rejects.toBeInstanceOf(ApiError);
});

it("surfaces a GHN failure without retrying the booking automatically", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 502, message: "GHN is not configured", data: null,
	}), { status: 502 }));
	vi.stubGlobal("fetch", fetch);

	await expect(shipStaffOrder("ORD_1")).rejects.toMatchObject({
		status: 502, message: "GHN is not configured",
	});
	expect(fetch).toHaveBeenCalledTimes(1);
});

const pendingOrder = {
	orderId: "ORD_1",
	customerId: "CUS_1",
	customerName: "Jane",
	status: "PENDING",
	total: 10000,
	address: "addr",
	recipientName: "Jane",
	phone: "090",
	items: [],
	createdAt: "2026-11-01T00:00:00Z",
	updatedAt: "2026-11-01T00:00:00Z",
	payment: null,
};

it("accepts or rejects a staff order with a PATCH body", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: { ...pendingOrder, status: "CANCELLED" },
	})));
	vi.stubGlobal("fetch", fetch);

	const result = await updateStaffOrderStatus("ORD & 1", "CANCELLED");

	expect(result.status).toBe("CANCELLED");
	const [url, init] = fetch.mock.calls[0];
	expect(String(url)).toBe(
		"http://localhost:8080/api/v1/staff/orders/ORD%20%26%201/status",
	);
	expect(init.method).toBe("PATCH");
	expect(init.headers.get("Authorization")).toBe("Bearer test-token");
	expect(init.headers.get("Content-Type")).toBe("application/json");
	expect(init.body).toBe(JSON.stringify({ status: "CANCELLED" }));
});

it("completes an order through the admin override endpoint", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: { ...pendingOrder, status: "COMPLETED" },
	})));
	vi.stubGlobal("fetch", fetch);

	const result = await completeOrder("ORD/1");

	expect(result.status).toBe("COMPLETED");
	const [url, init] = fetch.mock.calls[0];
	expect(String(url)).toBe(
		"http://localhost:8080/api/v1/admin/orders/ORD%2F1/complete",
	);
	expect(init.method).toBe("POST");
	expect(init.headers.get("Authorization")).toBe("Bearer test-token");
});

it("rejects a malformed complete response", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: { ...pendingOrder, status: "NOT_A_STATUS" },
	})));
	vi.stubGlobal("fetch", fetch);

	await expect(completeOrder("ORD_1")).rejects.toBeInstanceOf(ApiError);
});

const refund = {
	refundRequestId: "RFD_ORD_1",
	status: "PENDING",
	reason: "Two fish arrived dead.",
	requestedAt: "2026-12-01T10:00:00Z",
	decidedAt: null,
};
const refundRequestedOrder = {
	...pendingOrder,
	status: "REFUND_REQUESTED",
	refund,
};

it("accepts a refund through the staff endpoint and parses the order", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const accepted = {
		...refundRequestedOrder,
		status: "REFUNDED",
		refund: { ...refund, status: "APPROVED", decidedAt: "2026-12-02T02:00:00Z" },
	};
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: accepted,
	})));
	vi.stubGlobal("fetch", fetch);

	const result = await acceptRefund("ORD /1");

	expect(result).toMatchObject(accepted);
	const [url, init] = fetch.mock.calls[0];
	expect(String(url)).toBe(
		"http://localhost:8080/api/v1/staff/orders/ORD%20%2F1/refund/accept",
	);
	expect(init.method).toBe("POST");
	expect(init.body).toBeUndefined();
	expect(init.headers.get("Authorization")).toBe("Bearer test-token");
});

it("rejects a refund through the staff endpoint and parses the order", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const rejected = {
		...refundRequestedOrder,
		status: "COMPLETED",
		refund: { ...refund, status: "REJECTED", decidedAt: "2026-12-02T03:00:00Z" },
	};
	const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: rejected,
	})));
	vi.stubGlobal("fetch", fetch);

	const result = await rejectRefund("ORD_1");

	expect(result).toMatchObject(rejected);
	const [url, init] = fetch.mock.calls[0];
	expect(String(url)).toBe(
		"http://localhost:8080/api/v1/staff/orders/ORD_1/refund/reject",
	);
	expect(init.method).toBe("POST");
	expect(init.body).toBeUndefined();
	expect(init.headers.get("Authorization")).toBe("Bearer test-token");
});

it("does not accept a malformed refund decision response", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
		code: 200, message: "OK", data: { ...refundRequestedOrder, status: "NOT_A_STATUS" },
	}))));

	await expect(rejectRefund("ORD_1")).rejects.toBeInstanceOf(ApiError);
});
