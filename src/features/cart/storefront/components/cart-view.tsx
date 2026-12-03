"use client";

import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
	ArrowRightOutlined,
	DeleteOutlined,
	LockOutlined,
	SafetyCertificateOutlined,
	TruckOutlined,
} from "@ant-design/icons";
import { App, Button } from "antd";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { MediaPlaceholder } from "@/components/ui/media-placeholder";
import { isOptimizableImageUrl } from "@/lib/utils/image-src";
import { getAuthErrorMessage } from "@/features/auth/api/auth.api";
import { withReturnTo } from "@/features/auth/storefront/model/redirect";
import { effectiveStock } from "@/features/stock/model/effective-stock";
import { stockInterestKey, useStockSnapshots } from "@/features/stock/use-stock-snapshots";
import { formatVndPrice } from "@/features/products/storefront/model/product-format";

import { removeCartItem, updateCartItem } from "../../api/cart.api";
import type { Cart, CartItem } from "../../types";
import { useCart } from "../hooks/use-cart";
import { CompatibilityCard } from "./compatibility-card";
import styles from "./cart-view.module.css";

function replaceItem(cart: Cart, updated: CartItem): Cart {
	const items = cart.items.map((item) =>
		item.cartItemId === updated.cartItemId ? updated : item,
	);

	return {
		...cart,
		items,
		totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
		totalAmount: items.reduce((sum, item) => sum + item.lineTotal, 0),
	};
}

function CartFrame({
	count,
	children,
}: {
	count?: number | null;
	children: ReactNode;
}) {
	return (
		<section className={styles.page}>
			<div className={`page-container ${styles.container}`}>
				<header className={styles.intro}>
					{count != null && (
						<p className={styles.eyebrow}>
							<span className={styles.dot} aria-hidden="true" />
							{count} {count === 1 ? "item" : "items"} in your cart
							<span className={styles.eyebrowDivider} aria-hidden="true">
								|
							</span>
							Aquatic Husbandry Direct
						</p>
					)}
					<h1>Your Cart</h1>
					<p>Review your aquarium essentials before checkout.</p>
				</header>

				{children}
			</div>
		</section>
	);
}

const NO_ITEMS: CartItem[] = [];

export function CartView() {
	const { state, reload, setCart } = useCart();
	const { message } = App.useApp();
	const [busyItemId, setBusyItemId] = useState<string | null>(null);

	const items = state.status === "ready" ? state.cart.items : NO_ITEMS;
	const interests = useMemo(() => items.map((item) => ({
		kind: "variant" as const,
		productId: item.productId,
		variantId: item.variantId,
	})), [items]);
	const snapshots = useStockSnapshots(interests);
	const effectiveByLine = useMemo(() => {
		const result = new Map<string, number | null>();
		for (const item of items) {
			result.set(item.cartItemId, effectiveStock(snapshots.get(stockInterestKey({
				kind: "variant", productId: item.productId, variantId: item.variantId,
			})), item.stock));
		}
		return result;
	}, [items, snapshots]);

	const lineStock = (item: CartItem) => effectiveByLine.get(item.cartItemId) ?? item.stock;

	if (state.status === "loading") {
		return (
			<CartFrame>
				<LoadingState className={styles.stateCard} rows={6} label="Loading cart" />
			</CartFrame>
		);
	}

	if (state.status === "anonymous") {
		return (
			<CartFrame>
				<EmptyState
					className={styles.stateCard}
					title="Sign in to view your cart"
					description="Your cart is saved to your account. Sign in to see your items, or create an account to start one."
					action={
						<div className={styles.gateActions}>
							<Button
								type="primary"
								href={withReturnTo("/login", "/cart")}
							>
								Log In
							</Button>
							<Button href={withReturnTo("/register", "/cart")}>
								Create Account
							</Button>
							<Link className={styles.gateLink} href="/products">
								Continue shopping
							</Link>
						</div>
					}
				/>
			</CartFrame>
		);
	}

	if (state.status === "error") {
		return (
			<CartFrame>
				<ErrorState
					className={styles.stateCard}
					title="Could not load your cart"
					description={state.message}
					onRetry={reload}
				/>
			</CartFrame>
		);
	}

	const { cart } = state;

	async function changeQuantity(item: CartItem, next: number) {
		if (busyItemId || next < 1 || next > lineStock(item)) {
			return;
		}

		setBusyItemId(item.cartItemId);

		try {
			const updated = await updateCartItem(item.cartItemId, next);
			setCart(replaceItem(cart, updated));
		} catch (error) {
			message.error(getAuthErrorMessage(error));
		} finally {
			setBusyItemId(null);
		}
	}

	async function removeItem(item: CartItem) {
		if (busyItemId) {
			return;
		}

		setBusyItemId(item.cartItemId);

		try {
			await removeCartItem(item.cartItemId);
			reload();
			message.success(`Removed ${item.productName} from your cart.`);
		} catch (error) {
			message.error(getAuthErrorMessage(error));
		} finally {
			setBusyItemId(null);
		}
	}

	if (cart.items.length === 0) {
		return (
			<CartFrame count={0}>
				<EmptyState
					className={styles.stateCard}
					title="Your cart is empty"
					description="Add a few aquarium essentials and they will show up here."
					action={
						<Button type="primary" href="/products">
							Browse Products
						</Button>
					}
				/>
			</CartFrame>
		);
	}

	const hasUnavailableItem = cart.items.some(
		(item) => lineStock(item) < item.quantity,
	);

	return (
		<CartFrame count={cart.totalQuantity}>
			<div className={styles.layout}>
				<div className={styles.mainColumn}>
					<div className={styles.itemsCard}>
						<div className={styles.tableHead} aria-hidden="true">
							<span className={styles.headItem}>Item &amp; Spec</span>
							<span>Quantity</span>
							<span>Subtotal</span>
							<span />
						</div>

						<ul className={styles.items}>
							{cart.items.map((item) => {
								const busy = busyItemId === item.cartItemId;
								const available = lineStock(item);
								const short = available > 0 && available < item.quantity;

								return (
									<li key={item.cartItemId} className={styles.item}>
										<div className={styles.thumb}>
											{isOptimizableImageUrl(item.thumbnail) ? (
												<Image
													src={item.thumbnail}
													alt={item.productName}
													fill
													sizes="96px"
													className={styles.thumbImage}
												/>
											) : (
												<MediaPlaceholder label="" />
											)}
										</div>

										<div className={styles.itemInfo}>
											<h2 className={styles.itemName}>{item.productName}</h2>
											<p className={styles.itemMeta}>SKU: {item.sku}</p>
											<p className={styles.itemPrice}>
												{formatVndPrice(item.price)} each
											</p>
											{available < 1 && (
												<p className={styles.stockWarning}>
													Out of stock
												</p>
											)}
											{short && (
												<p className={styles.stockWarning}>
													Only {available} left — reduce the quantity
													before checkout.
												</p>
											)}
										</div>

										<div
											className={styles.stepper}
											role="group"
											aria-label={`Quantity for ${item.productName}`}
										>
											<button
												type="button"
												className={styles.stepButton}
												aria-label={`Decrease quantity for ${item.productName}`}
												disabled={busy || available < 1 || item.quantity <= 1}
												onClick={() =>
													void changeQuantity(item, item.quantity - 1)
												}
											>
												−
											</button>
											<output className={styles.quantity} aria-live="polite">
												{item.quantity}
											</output>
											<button
												type="button"
												className={styles.stepButton}
												aria-label={`Increase quantity for ${item.productName}`}
												disabled={
													busy ||
													available < 1 ||
													item.quantity >= available
												}
												onClick={() =>
													void changeQuantity(item, item.quantity + 1)
												}
											>
												+
											</button>
										</div>

										<p className={styles.lineTotal}>
											{formatVndPrice(item.lineTotal)}
										</p>

										<button
											type="button"
											className={styles.removeButton}
											aria-label={`Remove ${item.productName} from cart`}
											disabled={busy}
											onClick={() => void removeItem(item)}
										>
											<DeleteOutlined />
										</button>
									</li>
								);
							})}
						</ul>
					</div>

					<div className={styles.assuranceCard}>
						<SafetyCertificateOutlined className={styles.assuranceIcon} />
						<div>
							<h2>100% Live Arrival Guarantee</h2>
							<p>
								Live livestock orders are carefully packed for safe
								transport with climate-controlled packaging, oxygenation
								buffers, and heating or ice packs according to current
								regional weather.
							</p>
						</div>
					</div>

					{cart.compatibility ? (
						<CompatibilityCard compatibility={cart.compatibility} />
					) : null}
				</div>

				<aside className={styles.summary} aria-labelledby="cart-summary-title">
					<h2 id="cart-summary-title">Order Summary</h2>
					<p className={styles.summaryNote}>
						Dispatching from verified aquatic nursery
					</p>

					<div className={styles.summaryRow}>
						<span>Subtotal</span>
						<span>{formatVndPrice(cart.totalAmount)}</span>
					</div>

					<div className={styles.totalRow}>
						<span>Total</span>
						<strong>{formatVndPrice(cart.totalAmount)}</strong>
					</div>

					<Link
						href="/checkout"
						className={`${styles.checkoutLink} ${
							hasUnavailableItem ? styles.checkoutLinkDisabled : ""
						}`}
						aria-disabled={hasUnavailableItem || undefined}
						tabIndex={hasUnavailableItem ? -1 : undefined}
						onClick={(event) => {
							if (hasUnavailableItem) {
								event.preventDefault();
							}
						}}
					>
						Proceed to Checkout <ArrowRightOutlined />
					</Link>

					{hasUnavailableItem && (
						<p className={styles.stockWarning}>
							Adjust or remove items that are no longer available in the
							requested quantity before checking out.
						</p>
					)}

					<Link href="/products" className={styles.continueLink}>
						← Continue Shopping
					</Link>

					<ul className={styles.trustList}>
						<li>
							<LockOutlined /> Secure checkout with 256-bit encryption
						</li>
						<li>
							<SafetyCertificateOutlined /> Healthy livestock guarantee
							(14-day quarantine)
						</li>
						<li>
							<TruckOutlined /> Carefully packed climate-controlled
							shipping
						</li>
					</ul>
				</aside>
			</div>
		</CartFrame>
	);
}
