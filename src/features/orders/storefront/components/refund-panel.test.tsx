import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { App } from "antd";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/client";

import { getOrder, requestRefund } from "../../api/orders.api";
import type { OrderView } from "../../types";
import { RefundPanel } from "./refund-panel";

vi.mock("../../api/orders.api", () => ({
	getOrder: vi.fn(),
	requestRefund: vi.fn(),
}));

const baseOrder: OrderView = {
	orderId: "ORD_1", customerId: "CUS_1", customerName: "Jane",
	status: "COMPLETED", total: 10000, address: "12 Le Loi",
	recipientName: "Jane", phone: "0900000000",
	shippingProvince: null, shippingWard: null, ghnOrderCode: null,
	items: [], createdAt: "2026-11-11T10:00:00Z", updatedAt: "2026-11-11T10:00:00Z",
	payment: null, paymentExpiresAt: null, cancellationReason: null, refund: null,
};

const pendingRefund = {
	refundRequestId: "RFD_1", status: "PENDING" as const,
	reason: "Two fish arrived dead.",
	requestedAt: "2026-12-01T10:00:00Z", decidedAt: null,
};

const requested: OrderView = {
	...baseOrder, status: "REFUND_REQUESTED", refund: pendingRefund,
};

function renderPanel(order: OrderView, onUpdated = vi.fn()) {
	render(<App><RefundPanel order={order} onUpdated={onUpdated} /></App>);
	return onUpdated;
}

beforeEach(() => {
	vi.clearAllMocks();
	vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({
		matches: false, addListener() {}, removeListener() {},
		addEventListener() {}, removeEventListener() {},
	}));
	vi.stubGlobal("ResizeObserver", class {
		observe() {}
		unobserve() {}
		disconnect() {}
	});
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function openDialog() {
	fireEvent.click(screen.getByRole("button", { name: "Request refund" }));
	return screen.getByLabelText("Reason for refund") as HTMLTextAreaElement;
}

it("offers the request only on a completed order with no refund", () => {
	renderPanel(baseOrder);
	expect(screen.getByText(/tell us why you want a refund/i)).toBeTruthy();
	expect(screen.getByRole("button", { name: "Request refund" })).toBeTruthy();
});

it("hides the request after rejection", () => {
	const order: OrderView = {
		...baseOrder,
		refund: {
			...pendingRefund, status: "REJECTED",
			decidedAt: "2026-12-02T09:30:00Z",
		},
	};
	renderPanel(order);
	expect(screen.queryByRole("button", { name: "Request refund" })).toBeNull();
	expect(screen.getByText(/refund request was rejected/i)).toBeTruthy();
	expect(screen.getByText(/2 Dec 2026/)).toBeTruthy();
	expect(screen.getByRole("link", { name: "Contact support" }).getAttribute("href")).toBe("/contact");
});

it("shows the reason and requested date for a pending request", () => {
	renderPanel(requested);
	expect(screen.getByText("Refund requested")).toBeTruthy();
	expect(screen.getByText(pendingRefund.reason)).toBeTruthy();
	expect(screen.getByText(/1 Dec 2026/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Request refund" })).toBeNull();
	expect(screen.queryByLabelText("Reason for refund")).toBeNull();
});

it("shows the approval decision for a refunded order", () => {
	renderPanel({
		...baseOrder, status: "REFUNDED",
		refund: {
			...pendingRefund, status: "APPROVED",
			decidedAt: "2026-12-02T09:30:00Z",
		},
	});
	expect(screen.getByText("Refund approved")).toBeTruthy();
	expect(screen.getByText(/2 Dec 2026/)).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Request refund" })).toBeNull();
});

it("limits the reason to 1000 characters with a visible counter", () => {
	renderPanel(baseOrder);
	const textarea = openDialog();
	expect(textarea.maxLength).toBe(1000);
	expect(document.querySelector(".ant-input-data-count")?.textContent).toContain("1000");
});

it("refuses a reason shorter than 10 characters", () => {
	renderPanel(baseOrder);
	fireEvent.change(openDialog(), { target: { value: "too short" } });
	fireEvent.click(screen.getByRole("button", { name: "Send refund request" }));
	expect(screen.getByText(/at least 10 characters/i)).toBeTruthy();
	expect(requestRefund).not.toHaveBeenCalled();
});

it("sends the trimmed reason, updates the order, and confirms success", async () => {
	const onUpdated = renderPanel(baseOrder);
	vi.mocked(requestRefund).mockResolvedValueOnce(requested);
	fireEvent.change(openDialog(), { target: { value: "  Two fish arrived dead.  " } });
	fireEvent.click(screen.getByRole("button", { name: "Send refund request" }));

	await waitFor(() => expect(requestRefund).toHaveBeenCalledWith("ORD_1", "Two fish arrived dead."));
	expect(onUpdated).toHaveBeenCalledWith(requested);
	expect(await screen.findByText("Refund request sent.")).toBeTruthy();
});

it("re-fetches the order and reports the backend message on 409", async () => {
	const onUpdated = renderPanel(baseOrder);
	vi.mocked(requestRefund).mockRejectedValueOnce(
		new ApiError("a refund request already exists for this order", 409),
	);
	vi.mocked(getOrder).mockResolvedValueOnce(requested);
	fireEvent.change(openDialog(), { target: { value: "Two fish arrived dead." } });
	fireEvent.click(screen.getByRole("button", { name: "Send refund request" }));

	expect(await screen.findByText("a refund request already exists for this order")).toBeTruthy();
	await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(requested));
	expect(getOrder).toHaveBeenCalledWith("ORD_1");
});

it("keeps the reason and shows other failures without updating the order", async () => {
	const onUpdated = renderPanel(baseOrder);
	vi.mocked(requestRefund).mockRejectedValueOnce(new ApiError("service unavailable", 503));
	fireEvent.change(openDialog(), { target: { value: "Two fish arrived dead." } });
	fireEvent.click(screen.getByRole("button", { name: "Send refund request" }));

	expect(await screen.findByText("service unavailable")).toBeTruthy();
	expect((screen.getByLabelText("Reason for refund") as HTMLTextAreaElement).value).toBe("Two fish arrived dead.");
	expect(onUpdated).not.toHaveBeenCalled();
});

it("disables sending while the request is in flight", async () => {
	renderPanel(baseOrder);
	let resolve!: (order: OrderView) => void;
	vi.mocked(requestRefund).mockReturnValueOnce(
		new Promise<OrderView>((done) => { resolve = done; }),
	);
	fireEvent.change(openDialog(), { target: { value: "Two fish arrived dead." } });
	fireEvent.click(screen.getByRole("button", { name: "Send refund request" }));

	await waitFor(() => {
		expect((screen.getByRole("button", { name: /Send refund request/i }) as HTMLButtonElement).disabled).toBe(true);
	});
	fireEvent.click(screen.getByRole("button", { name: /Send refund request/i }));
	expect(requestRefund).toHaveBeenCalledTimes(1);

	await act(async () => resolve(requested));
	expect(await screen.findByText("Refund request sent.")).toBeTruthy();
});
