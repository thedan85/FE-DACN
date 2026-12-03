"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { App, Alert } from "antd";

import { useAuthStore } from "@/stores/auth-store";
import { addToCart } from "@/features/cart/api/cart.api";
import { withReturnTo } from "@/features/auth/storefront/model/redirect";
import type { VariantDetail } from "../../types";
import { formatVndPrice } from "../model/product-format";

import styles from "./product-purchase-panel.module.css";

type ProductPurchasePanelProps = {
	variant: VariantDetail;
	/** Live effective stock supplied by the detail view; DTO value when absent. */
	effectiveStock?: number | null;
};

type Notice = { kind: "auth" } | { kind: "error"; text: string };

/**
 * Price row, quantity stepper and Add to cart — the purchase subsection of
 * the reference design.
 *
 * Decision D13 still holds: `POST /cart/items` is called for real; a 401 (the
 * norm while signed out) renders a "Sign in to purchase" notice with a
 * `/login` link instead of pretending the item was added. Every other failure
 * surfaces the backend's message. No fake success, no silent failure.
 *
 * Auth handling is proactive but hydration-safe: while the auth session is
 * still resolving (`status === "loading"`) the button is disabled so no
 * premature request fires; once it resolves to `anonymous` a click shows the
 * sign-in notice **without** a network request. The 401 fallback path stays
 * for tokens that expire mid-session.
 *
 * The parent keys this component on `variant.variantId`, so switching
 * variants remounts it and every piece of local state (quantity, notice,
 * in-flight flag) starts fresh — no effect-based resynchronisation needed.
 */
export function ProductPurchasePanel({
	variant,
	effectiveStock,
}: ProductPurchasePanelProps) {
	const { message } = App.useApp();
	const pathname = usePathname();
	const authStatus = useAuthStore((state) => state.status);

	const [quantity, setQuantity] = useState(1);
	const [submitting, setSubmitting] = useState(false);
	const [notice, setNotice] = useState<Notice | null>(null);

	const available = effectiveStock == null ? variant.stock : effectiveStock;
	const soldOut = available <= 0;
	const short = !soldOut && quantity > available;
	const canSubmit =
		!soldOut &&
		!short &&
		quantity >= 1 &&
		!submitting &&
		authStatus !== "loading";

	function decreaseQuantity() {
		setQuantity((current) => Math.max(1, current - 1));
	}

	function increaseQuantity() {
		setQuantity((current) =>
			Math.min(Math.max(available, 1), current + 1),
		);
	}

	async function handleAddToCart() {
		if (!canSubmit) {
			return;
		}

		// Signed-out click: show the sign-in notice without a doomed request.
		// The 401 fallback below still covers tokens that expire mid-session.
		if (authStatus === "anonymous") {
			setNotice({ kind: "auth" });
			return;
		}

		setSubmitting(true);
		setNotice(null);

		const outcome = await addToCart({
			variantId: variant.variantId,
			quantity,
		});

		if (outcome.status === "added") {
			message.success(
				`Added ${outcome.item.quantity} × ${outcome.item.sku} to your cart.`,
			);
		} else if (outcome.status === "auth-required") {
			setNotice({ kind: "auth" });
		} else {
			setNotice({ kind: "error", text: outcome.message });
		}

		setSubmitting(false);
	}

	return (
		<div className={styles.root}>
			<p className={styles.price}>{formatVndPrice(variant.price)}</p>

			<div className={styles.actions}>
				<div
					className={styles.stepper}
					role="group"
					aria-label="Quantity"
				>
					<button
						type="button"
						className={styles.stepButton}
						aria-label="Decrease quantity"
						disabled={soldOut || quantity <= 1}
						onClick={decreaseQuantity}
					>
						−
					</button>
					<output className={styles.quantity} aria-live="polite">
						{quantity}
					</output>
					<button
						type="button"
						className={styles.stepButton}
						aria-label="Increase quantity"
						disabled={soldOut || quantity >= available}
						onClick={increaseQuantity}
					>
						+
					</button>
				</div>

				<button
					type="button"
					className={styles.addButton}
					aria-busy={submitting}
					disabled={!canSubmit}
					onClick={handleAddToCart}
				>
					{submitting ? "ADDING…" : "ADD TO CART"}
				</button>
			</div>

			{soldOut && (
				<p className={styles.soldOut}>This variant is out of stock.</p>
			)}

			{short && (
				<Alert
					className={styles.notice}
					role="alert"
					type="warning"
					showIcon
					title={`Only ${available} left in stock`}
					description="Reduce the quantity to add this item to your cart. Your quantity was not changed."
				/>
			)}

			{notice?.kind === "auth" && (
				<Alert
					className={styles.notice}
					role="alert"
					type="warning"
					showIcon
					title="Sign in to purchase"
					description={
						<>
							Sign in or create an account to add this item. You will
							come back to this product.{" "}
							<Link
								className={styles.signInLink}
								href={withReturnTo("/login", pathname)}
							>
								Sign in
							</Link>{" "}
							or{" "}
							<Link
								className={styles.signInLink}
								href={withReturnTo("/register", pathname)}
							>
								create an account
							</Link>
							.
						</>
					}
				/>
			)}

			{notice?.kind === "error" && (
				<Alert
					className={styles.notice}
					role="alert"
					type="error"
					showIcon
					title="Could not add to cart"
					description={
						<>
							{notice.text} Check your connection and try again with
							the button above.
						</>
					}
				/>
			)}
		</div>
	);
}
