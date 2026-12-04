import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { App } from "antd";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useAuthStore } from "@/stores/auth-store";
import { useNotificationStore } from "@/features/notifications/store";

import { OrderDetailView } from "./order-detail-view";

vi.mock("@/features/auth/session", () => ({ getAuthHeaders: () => ({}) }));

const order = {
	orderId: "ORD_1", customerId: "CUS_1", customerName: "Jane",
	status: "PENDING", total: 10000, address: "12 Le Loi",
	recipientName: "Jane", phone: "0900000000",
	items: [{
		orderId: "ORD_1", variantId: "VAR_1", sku: "GUPPY", quantity: 1,
		unitPrice: 10000, productName: "Guppy", createdAt: "2026-11-11T10:00:00Z",
	}],
	createdAt: "2026-11-11T10:00:00Z", updatedAt: "2026-11-11T10:00:00Z",
	payment: { method: "CREDIT_CARD", status: "PENDING", transactionId: null, paidAt: null },
	paymentExpiresAt: "2026-11-11T10:15:00Z", cancellationReason: null,
};

beforeEach(() => {
	useNotificationStore.setState({ revision: 0 });
	useAuthStore.setState({ status: "authenticated", hydrate: async () => {} });
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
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
	vi.useRealTimers();
	cleanup();
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

const review = {
	reviewId: "REV_1", variantId: "VAR_1", customerName: "Jane",
	verifiedPurchase: true, rating: 4, comment: "Healthy fish, packed well.",
	createdAt: "2026-11-30T10:00:00Z", updatedAt: "2026-11-30T10:00:00Z",
};

function response(data: unknown, status = 200, message = "OK") {
	return new Response(JSON.stringify({ code: status, message, data }), { status });
}

function mount(facts = {}, reviews: unknown[] = []) {
	const fetch = vi.fn().mockImplementation((url) => Promise.resolve(response(
		String(url).includes("/reviews")
			? { content: reviews, page: 0, size: 100, totalElements: reviews.length, totalPages: 1 }
			: { ...order, ...facts },
	)));
	vi.stubGlobal("fetch", fetch);
	render(<App><OrderDetailView orderId="ORD_1" /></App>);
	return fetch;
}

it("shows the persisted deadline with totals, navigation, and Pay Now without lifecycle requests", async () => {
	const fetch = mount();
	const deadline = await screen.findByText(/Payment deadline:/);
	expect(deadline.textContent).toContain("11 Nov 2026");
	expect(deadline.textContent).toContain("10:15");
	expect(deadline.textContent).toContain("UTC");
	expect(screen.getByText("Guppy")).toBeTruthy();
	expect(screen.getAllByText(/10[.,]000/).length).toBeGreaterThan(0);
	expect(screen.getByRole("link", { name: /Back to My Orders/ }).getAttribute("href")).toBe("/account/orders");
	expect(screen.getByRole("button", { name: "Pay Now" })).toBeTruthy();
	expect(screen.getByRole("heading", { name: "Payment method" }).parentElement?.textContent)
		.toContain("Pending");
	expect(fetch).toHaveBeenCalledTimes(1);
	expect(String(fetch.mock.calls[0][0])).toBe("http://localhost:8080/api/v1/orders/ORD_1");
});

it("mounts the refund panel on a completed order with no refund", async () => {
	mount({ status: "COMPLETED" });
	expect(await screen.findByRole("button", { name: "Request refund" })).toBeTruthy();
});

it("refreshes shipment details after the inbox revision changes", async () => {
	const fetch = mount({ status: "CONFIRMED" });
	expect(await screen.findByText("Your order is being prepared")).toBeTruthy();
	fetch.mockResolvedValueOnce(new Response(JSON.stringify({
		code: 200, message: "OK", data: { ...order, status: "COMPLETED" },
	})));

	await act(async () => { useNotificationStore.setState({ revision: 1 }); });

	expect(await screen.findByText("Your order has been delivered")).toBeTruthy();
	await screen.findByRole("button", { name: "Write review for Guppy" });
	expect(fetch).toHaveBeenCalledTimes(3);
});

it("polls active order details while the customer page is open", async () => {
	vi.useFakeTimers();
	const fetch = mount({ status: "CONFIRMED" });
	await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
	expect(screen.getByText("Your order is being prepared")).toBeTruthy();
	fetch.mockResolvedValueOnce(response({ ...order, status: "SHIPPING" }));

	await act(async () => { await vi.advanceTimersByTimeAsync(2000); });

	expect(fetch).toHaveBeenCalledTimes(2);
	expect(screen.getByText("Your order is on its way")).toBeTruthy();
});

it("shows the shipping step after the customer inbox receives a shipment update", async () => {
	const fetch = mount({ status: "CONFIRMED" });
	expect(await screen.findByText("Your order is being prepared")).toBeTruthy();
	fetch.mockResolvedValueOnce(response({ ...order, status: "SHIPPING" }));

	await act(async () => { useNotificationStore.setState({ revision: 1 }); });

	expect(await screen.findByText("Your order is on its way")).toBeTruthy();
	const timeline = screen.getByRole("list", { name: "Delivery progress" });
	expect(within(timeline).getByText("Shipped").closest("li")?.getAttribute("aria-current")).toBe("step");
});

it.each(["REFUND_REQUESTED", "REFUNDED"])(
	"renders all four delivery steps done for %s orders",
	async (status) => {
		mount({ status });
		const timeline = await screen.findByRole("list", { name: "Delivery progress" });
		await waitFor(() => {
			expect(timeline.querySelectorAll(".anticon-check")).toHaveLength(4);
		});
		expect(within(timeline).queryByText("Pending")).toBeNull();
	},
);

it("shows the real Pay Now pause envelope without navigating or changing authoritative facts", async () => {
	const fetch = mount();
	const assign = vi.fn();
	vi.stubGlobal("location", { ...window.location, assign });
	const payNow = await screen.findByRole("button", { name: "Pay Now" });
	fetch.mockResolvedValueOnce(new Response(JSON.stringify({
		code: 409, message: "online payment is temporarily unavailable", data: null,
	}), { status: 409 }));
	fireEvent.click(payNow);
	expect(await screen.findByText("online payment is temporarily unavailable")).toBeTruthy();
	expect(screen.getByRole("heading", { name: "Payment method" }).parentElement?.textContent)
		.toContain("Pending");
	expect(screen.getByText(/Payment deadline:/)).toBeTruthy();
	expect(screen.getByRole("link", { name: /Back to My Orders/ })).toBeTruthy();
	expect(fetch).toHaveBeenCalledTimes(2);
	expect(String(fetch.mock.calls[1][0])).toBe("http://localhost:8080/api/v1/payments/vnpay/ORD_1");
	expect(assign).not.toHaveBeenCalled();
});

it.each([
	["PAYMENT_EXPIRED", /payment deadline passed/i],
	["STAFF_REJECTED", /store could not accept/i],
	["PAYMENT_FAILED", /payment failed/i],
])("shows customer-facing cancellation reason %s", async (cancellationReason, copy) => {
	const fetch = mount({ status: "CANCELLED", cancellationReason });
	expect(await screen.findByText(copy)).toBeTruthy();
	expect(screen.queryByText(/Payment deadline:/)).toBeNull();
	expect(screen.queryByRole("button", { name: "Pay Now" })).toBeNull();
	expect(screen.getByRole("heading", { name: "Payment method" }).parentElement?.textContent)
		.toContain("Pending");
	expect(fetch).toHaveBeenCalledTimes(1);
});

it.each([
	{ payment: { ...order.payment, method: "COD" } },
	{ paymentExpiresAt: null },
	{ payment: null },
	{ status: "CONFIRMED" },
	{ status: "CANCELLED", cancellationReason: null },
])("renders no extra fact for COD, null, or nonpending payload %j", async (facts) => {
	mount(facts);
	await screen.findByText("Guppy");
	expect(screen.queryByText(/Payment deadline:|Cancellation reason:/)).toBeNull();
});

async function fillReview() {
	const group = screen.getByRole("radiogroup", { name: "Rating" });
	fireEvent.click(within(group).getAllByRole("radio")[3]);
	fireEvent.change(screen.getByRole("textbox", { name: "Comment" }), {
		target: { value: "  Healthy fish, packed well.  " },
	});
}

it.each(["PENDING", "CONFIRMED", "SHIPPING", "CANCELLED"])("does not offer reviews or fetch them for %s orders", async (status) => {
	const fetch = mount({ status });
	await screen.findByText("Guppy");
	expect(screen.queryByRole("button", { name: /Write review/ })).toBeNull();
	expect(fetch.mock.calls.some(([url]) => String(url).includes("/reviews"))).toBe(false);
});

it("submits a completed item's rating and trimmed comment, then shows the saved review", async () => {
	const fetch = mount({ status: "COMPLETED" });
	fireEvent.click(await screen.findByRole("button", { name: "Write review for Guppy" }));
	await fillReview();
	fetch.mockResolvedValueOnce(response(review));
	fireEvent.click(screen.getByRole("button", { name: "Submit review" }));

	expect(await screen.findByText("Healthy fish, packed well.")).toBeTruthy();
	expect(screen.getByLabelText("Your rating: 4 out of 5")).toBeTruthy();
	expect(screen.queryByRole("button", { name: /Write review/ })).toBeNull();
	const [url, init] = fetch.mock.calls.find(([, init]) => init.method === "POST")!;
	expect(String(url)).toBe("http://localhost:8080/api/v1/variants/VAR_1/reviews");
	expect(JSON.parse(init.body)).toEqual({ rating: 4, comment: "Healthy fish, packed well." });
});

it("requires a rating and a nonblank comment without sending a review", async () => {
	const fetch = mount({ status: "COMPLETED" });
	fireEvent.click(await screen.findByRole("button", { name: /Write review/ }));
	fireEvent.change(screen.getByRole("textbox", { name: "Comment" }), { target: { value: "   " } });
	fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
	expect(await screen.findByText("Choose a rating from 1 to 5.")).toBeTruthy();
	expect(await screen.findByText("Write a comment.")).toBeTruthy();
	expect(fetch.mock.calls.some(([, init]) => init.method === "POST")).toBe(false);
});

it("shows existing reviews instead of offering duplicate submissions", async () => {
	mount({ status: "COMPLETED" }, [review]);
	expect(await screen.findByText(review.comment)).toBeTruthy();
	expect(screen.getByLabelText("Your rating: 4 out of 5")).toBeTruthy();
	expect(screen.queryByRole("button", { name: /Write review/ })).toBeNull();
});

it("keeps the draft after a server failure so the customer can retry", async () => {
	const fetch = mount({ status: "COMPLETED" });
	fireEvent.click(await screen.findByRole("button", { name: /Write review/ }));
	await fillReview();
	fetch.mockResolvedValueOnce(response(null, 503, "Reviews temporarily unavailable"));
	fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
	expect(await screen.findByText("Reviews temporarily unavailable")).toBeTruthy();
	expect((screen.getByRole("textbox", { name: "Comment" }) as HTMLTextAreaElement).value).toContain(review.comment);
	fetch.mockResolvedValueOnce(response(review));
	fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
	expect(await screen.findByText(review.comment)).toBeTruthy();
});

it("explains a duplicate review from another purchase without claiming success", async () => {
	const fetch = mount({ status: "COMPLETED" });
	fireEvent.click(await screen.findByRole("button", { name: /Write review/ }));
	await fillReview();
	fetch.mockResolvedValueOnce(response(null, 409, "review already exists for variant: VAR_1"));
	fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
	expect(await screen.findByText("You have already reviewed this item. Only one review per variant is allowed.")).toBeTruthy();
	expect(screen.queryByLabelText("Your rating: 4 out of 5")).toBeNull();
	expect((screen.getByRole("button", { name: "Submit review" }) as HTMLButtonElement).disabled).toBe(true);
});

it("offers a retry when saved reviews cannot load and does not offer an unchecked submission", async () => {
	const fetch = mount({ status: "COMPLETED" });
	fetch.mockResolvedValueOnce(response(null, 503, "Reviews temporarily unavailable"));
	expect(await screen.findByText("Could not load your reviews")).toBeTruthy();
	expect(screen.queryByRole("button", { name: /Write review/ })).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: /try again/i }));
	expect(await screen.findByRole("button", { name: /Write review/ })).toBeTruthy();
	await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3));
});

it("blocks repeat submissions while saving the review", async () => {
	const fetch = mount({ status: "COMPLETED" });
	fireEvent.click(await screen.findByRole("button", { name: /Write review/ }));
	await fillReview();
	let resolve!: (response: Response) => void;
	fetch.mockReturnValueOnce(new Promise<Response>((done) => { resolve = done; }));
	fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
	await waitFor(() => expect(fetch.mock.calls.filter(([, init]) => init.method === "POST")).toHaveLength(1));
	fireEvent.click(screen.getByRole("button", { name: /Submit review/ }));
	expect((screen.getByRole("textbox", { name: "Comment" }) as HTMLTextAreaElement).disabled).toBe(true);
	await act(async () => resolve(response(review)));
	expect(await screen.findByText(review.comment)).toBeTruthy();
	expect(fetch.mock.calls.filter(([, init]) => init.method === "POST")).toHaveLength(1);
});

it("renders review comments as text rather than executable markup", async () => {
	const comment = '<img src=x onerror="alert(1)">';
	mount({ status: "COMPLETED" }, [{ ...review, comment }]);
	const text = await screen.findByText(comment);
	expect(text.querySelector("img")).toBeNull();
});
