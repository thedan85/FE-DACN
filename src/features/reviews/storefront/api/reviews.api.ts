import { getAuthHeaders } from "@/features/auth/session";
import { ReviewSchema } from "@/features/products/schema/catalog.schema";
import type { Review } from "@/features/products/types";
import { ApiError, apiFetch } from "@/lib/api/client";
import { createApiResponseSchema, createPageResponseSchema } from "@/lib/api/schema";

const reviewResponse = createApiResponseSchema(ReviewSchema);
const reviewPageResponse = createApiResponseSchema(createPageResponseSchema(ReviewSchema));

export async function listOrderReviews(orderId: string): Promise<Review[]> {
	const reviews: Review[] = [];
	let page = 0;
	let totalPages = 1;
	do {
		const payload = await apiFetch<unknown>(
			`orders/${encodeURIComponent(orderId)}/reviews?page=${page}&size=100`,
			{ headers: getAuthHeaders() },
		);
		const parsed = reviewPageResponse.safeParse(payload);
		if (!parsed.success) {
			throw new ApiError("The review list response did not match the expected contract.", 500, payload);
		}
		reviews.push(...parsed.data.data.content);
		totalPages = parsed.data.data.totalPages;
		page += 1;
	} while (page < totalPages);
	return reviews;
}

export async function createReview(
	variantId: string,
	input: { rating: number; comment: string },
): Promise<Review> {
	const payload = await apiFetch<unknown>(`variants/${encodeURIComponent(variantId)}/reviews`, {
		method: "POST",
		headers: getAuthHeaders(),
		body: JSON.stringify(input),
	});
	const parsed = reviewResponse.safeParse(payload);
	if (!parsed.success) {
		throw new ApiError("The review response did not match the expected contract.", 500, payload);
	}
	return parsed.data.data;
}
