import { describe, expect, it } from "vitest";

import { PaymentMethodSchema } from "@/lib/api/schema";

import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "./labels";

it("labels confirmed and pending payments in Vietnamese", () => {
	expect(PAYMENT_STATUS_LABELS.CONFIRMED).toBe("Đã thanh toán");
	expect(PAYMENT_STATUS_LABELS.PENDING).toBe("Chờ thanh toán");
});

describe("payment method labels", () => {
	it("accepts the backend VIETQR method", () => {
		expect(PaymentMethodSchema.parse("VIETQR")).toBe("VIETQR");
	});

	it("labels every payment method", () => {
		for (const method of PaymentMethodSchema.options) {
			expect(PAYMENT_METHOD_LABELS[method]).toBeTruthy();
		}
	});
});
