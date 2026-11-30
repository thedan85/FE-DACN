import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createReview, listOrderReviews } from "./reviews.api";

vi.mock("@/features/auth/session", () => ({
	getAuthHeaders: () => ({ Authorization: "Bearer test-token" }),
}));

const review = {
	reviewId: "REV_1", variantId: "VAR_1", customerName: "Jane",
	verifiedPurchase: true, rating: 4, comment: "Healthy fish.",
	createdAt: "2026-11-30T10:00:00Z", updatedAt: "2026-11-30T10:00:00Z",
};

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1"));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function response(data: unknown) {
	return new Response(JSON.stringify({ code: 200, message: "OK", data }));
}

it("loads all pages of an order's own reviews with an encoded ID and auth", async () => {
	const fetch = vi.fn()
		.mockResolvedValueOnce(response({ content: [review], page: 0, size: 1, totalElements: 2, totalPages: 2 }))
		.mockResolvedValueOnce(response({ content: [{ ...review, reviewId: "REV_2", variantId: "VAR_2" }], page: 1, size: 1, totalElements: 2, totalPages: 2 }));
	vi.stubGlobal("fetch", fetch);
	expect((await listOrderReviews("ORD/1")).map(x => x.reviewId)).toEqual(["REV_1", "REV_2"]);
	expect(fetch).toHaveBeenCalledTimes(2);
	const [url, init] = fetch.mock.calls[1];
	expect(new URL(String(url)).pathname).toBe("/api/v1/orders/ORD%2F1/reviews");
	expect(new URL(String(url)).searchParams.get("page")).toBe("1");
	expect(new Headers(init.headers).get("Authorization")).toBe("Bearer test-token");
});

it("creates a variant review and validates the returned review", async () => {
	const fetch = vi.fn().mockResolvedValue(response(review));
	vi.stubGlobal("fetch", fetch);
	expect((await createReview("VAR/1", { rating: 4, comment: "Healthy fish." })).reviewId).toBe("REV_1");
	const [url, init] = fetch.mock.calls[0];
	expect(new URL(String(url)).pathname).toBe("/api/v1/variants/VAR%2F1/reviews");
	expect(init.method).toBe("POST");
	expect(JSON.parse(init.body)).toEqual({ rating: 4, comment: "Healthy fish." });
	expect(new Headers(init.headers).get("Authorization")).toBe("Bearer test-token");
});

it("rejects malformed success responses rather than showing a saved review", async () => {
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response({ ...review, rating: 6 })));
	await expect(createReview("VAR_1", { rating: 4, comment: "Healthy fish." })).rejects.toThrow(/contract/);
});
