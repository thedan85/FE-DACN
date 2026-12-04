"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
	ArrowLeftOutlined,
	CheckOutlined,
	ClockCircleOutlined,
	CustomerServiceOutlined,
	QuestionCircleOutlined,
	TruckOutlined,
} from "@ant-design/icons";
import { Button } from "antd";
import Image from "next/image";
import Link from "next/link";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { MediaPlaceholder } from "@/components/ui/media-placeholder";
import { isOptimizableImageUrl } from "@/lib/utils/image-src";
import { getAuthErrorMessage } from "@/features/auth/api/auth.api";
import { useNotificationStore } from "@/features/notifications/store";
import type { Review } from "@/features/products/types";
import { listOrderReviews } from "@/features/reviews/storefront/api/reviews.api";
import {
	formatDate,
	formatVndPrice,
} from "@/features/products/storefront/model/product-format";
import { ApiError } from "@/lib/api/client";
import { useAuthStore } from "@/stores/auth-store";
import type { OrderStatus } from "@/types";

import { getOrder } from "../../api/orders.api";
import type { OrderPayment, OrderView } from "../../types";
import {
	ORDER_STATUS_COPY,
	PAYMENT_STATUS_COPY,
	isDelivered,
	orderFact,
	paymentBadgeLabel,
	paymentMethodLabel,
} from "../model/order-display";
import { PayNowButton } from "./pay-now-button";
import { OrderItemReview } from "./order-item-review";
import { RefundPanel } from "./refund-panel";
import styles from "./order-detail-view.module.css";

const TIMELINE_STEPS = [
	{ key: "placed", title: "Order Placed" },
	{ key: "confirmed", title: "Confirmed" },
	{ key: "shipped", title: "Shipped" },
	{ key: "delivered", title: "Delivered" },
] as const;

const SHIPMENT_COPY: Record<OrderStatus, { title: string; text: string }> = {
	PENDING: {
		title: "Your order is being prepared",
		text: "We'll update this page once your order is confirmed.",
	},
	CONFIRMED: {
		title: "Your order is being prepared",
		text: "We're getting your order ready to ship.",
	},
	SHIPPING: {
		title: "Your order is on its way",
		text: "Your order has left our warehouse.",
	},
	COMPLETED: {
		title: "Your order has been delivered",
		text: "We hope everything arrived safely.",
	},
	CANCELLED: {
		title: "This order was cancelled",
		text: "This order will not be shipped.",
	},
	REFUND_REQUESTED: {
		title: "Your refund request is being reviewed",
		text: "We'll update this page once the store decides.",
	},
	REFUNDED: {
		title: "Your order was refunded",
		text: "The store approved your refund request.",
	},
};

type DetailState =
	| { status: "loading" }
	| { status: "not-found" }
	| { status: "error"; message: string }
	| { status: "ready"; order: OrderView };

const timelineFormatter = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	hour: "2-digit",
	minute: "2-digit",
	hour12: false,
});

function formatTimelineDate(iso: string | null | undefined): string | null {
	if (!iso) {
		return null;
	}

	const date = new Date(iso);

	if (Number.isNaN(date.getTime())) {
		return null;
	}

	return timelineFormatter.format(date).replace(",", " ·");
}

function activeStepIndex(status: OrderStatus): number {
	if (isDelivered(status)) {
		return 3;
	}

	switch (status) {
		case "SHIPPING":
			return 2;
		case "CONFIRMED":
			return 1;
		default:
			return 0;
	}
}

function stepMeta(index: number, order: OrderView): string {
	const { status } = order;

	if (index === 0) {
		return formatTimelineDate(order.createdAt) ?? "Placed";
	}

	if (index === 3) {
		return isDelivered(status)
			? (formatTimelineDate(order.updatedAt) ?? "Delivered")
			: "Pending";
	}

	if (index === 2) {
		if (status === "SHIPPING") {
			return formatTimelineDate(order.updatedAt) ?? "In transit";
		}

		return isDelivered(status) ? "Completed" : "Pending";
	}

	if (status === "CONFIRMED") {
		return formatTimelineDate(order.updatedAt) ?? "Completed";
	}

	return status === "SHIPPING" || isDelivered(status)
		? "Completed"
		: "Pending";
}

function paymentNote(payment: OrderPayment | null): string | null {
	if (!payment) {
		return null;
	}

	if (payment.paidAt) {
		return `Paid on ${formatDate(payment.paidAt) ?? "recorded date"}`;
	}

	if (payment.method === "COD" && payment.status === "PENDING") {
		return "Payment due on delivery.";
	}

	if (payment.transactionId) {
		return `Transaction ${payment.transactionId}`;
	}

	return null;
}

function PageFrame({ children }: { children: ReactNode }) {
	return (
		<section className={styles.page}>
			<div className={`page-container ${styles.shell}`}>
				<Link href="/account/orders" className={styles.back}>
					<ArrowLeftOutlined aria-hidden="true" />
					Back to My Orders
				</Link>

				<header className={styles.heading}>
					<h1 className={styles.title}>Order Details</h1>
					<p className={styles.subtitle}>
						Follow your order, from our store to your aquarium.
					</p>
				</header>

				{children}
			</div>
		</section>
	);
}

function DeliveryTimeline({ order }: { order: OrderView }) {
	const active = activeStepIndex(order.status);
	const allDone = isDelivered(order.status);

	return (
		<ol className={styles.timeline} aria-label="Delivery progress">
			{TIMELINE_STEPS.map((step, index) => {
				const done = allDone || index < active;
				const current = !allDone && index === active;
				const meta = stepMeta(index, order);

				return (
					<li
						key={step.key}
						className={styles.step}
						aria-current={current ? "step" : undefined}
					>
						<div className={styles.markerRow}>
							<span
								className={`${styles.marker} ${
									done
										? styles.markerDone
										: current
											? styles.markerCurrent
											: styles.markerUpcoming
								}`}
							>
								{done ? (
									<CheckOutlined aria-hidden="true" />
								) : current ? (
									step.key === "shipped" ? (
										<TruckOutlined aria-hidden="true" />
									) : (
										<ClockCircleOutlined aria-hidden="true" />
									)
								) : (
									<span className={styles.upcomingDot} />
								)}
							</span>

							{index < TIMELINE_STEPS.length - 1 && (
								<span
									className={`${styles.connector} ${
										done ? styles.connectorDone : styles.connectorUpcoming
									}`}
									aria-hidden="true"
								/>
							)}
						</div>

						<p className={styles.stepTitle}>{step.title}</p>
						<p className={styles.stepMeta}>{meta}</p>
					</li>
				);
			})}
		</ol>
	);
}

function OrderItems({ order }: { order: OrderView }) {
	const completed = order.status === "COMPLETED";
	const [reviews, setReviews] = useState<Review[] | null>(null);
	const [reviewError, setReviewError] = useState<string | null>(null);
	const [retryKey, setRetryKey] = useState(0);

	useEffect(() => {
		if (!completed) return;
		let active = true;
		listOrderReviews(order.orderId)
			.then((reviews) => { if (active) setReviews(reviews); })
			.catch((error: unknown) => { if (active) setReviewError(getAuthErrorMessage(error)); });
		return () => { active = false; };
	}, [order.orderId, completed, retryKey]);

	function retryReviews() {
		setReviewError(null);
		setRetryKey((key) => key + 1);
	}

	return (
		<section className={styles.section}>
			<div className={styles.sectionHeading}>
				<h2 className={styles.sectionTitle}>Order items</h2>
				<p className={styles.sectionCount}>
					{order.items.length} {order.items.length === 1 ? "item" : "items"}
				</p>
			</div>

			{completed && reviewError && (
				<ErrorState title="Could not load your reviews" description={reviewError} onRetry={retryReviews} />
			)}
			{completed && !reviews && !reviewError && <p role="status">Loading your reviews…</p>}
			<ul className={styles.itemsList}>
				{order.items.map((item, index) => (
					<li key={`${item.variantId}-${index}`} className={styles.item}>
						<div className={styles.thumb}>
							{isOptimizableImageUrl(item.thumbnail) ? (
								<Image
									src={item.thumbnail}
									alt=""
									fill
									sizes="80px"
									className={styles.thumbImage}
								/>
							) : (
								<MediaPlaceholder label="" />
							)}
						</div>

						<div className={styles.itemInfo}>
							<p className={styles.itemName}>
								{item.productName ?? item.sku}
							</p>
							<p className={styles.itemVariant}>
								{item.attributes.length > 0
									? item.attributes.join(" · ")
									: `SKU ${item.sku}`}{" "}
								×{item.quantity}
							</p>
							<p className={styles.itemUnit}>
								Unit price: {formatVndPrice(item.unitPrice)}
							</p>
							{completed && reviews && (
								<OrderItemReview
									variantId={item.variantId}
									name={item.productName ?? item.sku}
									review={reviews.find((review) => review.variantId === item.variantId)}
									onSubmitted={(review) => setReviews((current) => [...(current ?? []), review])}
								/>
							)}
						</div>

						<div className={styles.lineTotal}>
							<p className={styles.quantityLabel}>
								Quantity: {item.quantity}
							</p>
							<p className={styles.linePrice}>
								{formatVndPrice(item.unitPrice * item.quantity)}
							</p>
						</div>
					</li>
				))}
			</ul>
		</section>
	);
}

function DeliveryAndPayment({ order }: { order: OrderView }) {
	const note = paymentNote(order.payment);

	return (
		<section className={styles.bottomGrid}>
			<div>
				<h2 className={styles.sectionTitle}>Shipping address</h2>
				<p className={styles.addressName}>{order.recipientName}</p>
				<p className={styles.addressText}>{order.address}</p>
				<p className={styles.addressText}>{order.phone}</p>
			</div>

			<div>
				<h2 className={styles.sectionTitle}>Payment method</h2>

				{order.payment ? (
					<>
						<div className={styles.paymentRow}>
							<span className={styles.paymentBadge} aria-hidden="true">
								{paymentBadgeLabel(order.payment)}
							</span>
							<span className={styles.paymentMethod}>
								{paymentMethodLabel(order.payment.method)}
							</span>
							<span
								className={styles.paymentStatus}
								data-status={order.payment.status}
							>
								{PAYMENT_STATUS_COPY[order.payment.status]}
							</span>
						</div>

						{note && <p className={styles.paymentNote}>{note}</p>}

						<PayNowButton
							order={order}
							className={`${styles.shipmentAction} ${styles.payNow}`}
						/>
					</>
				) : (
					<p className={styles.paymentNote}>Payment details unavailable.</p>
				)}
			</div>
		</section>
	);
}

function OrderSummary({ order }: { order: OrderView }) {
	const subtotal = order.items.reduce(
		(sum, item) => sum + item.unitPrice * item.quantity,
		0,
	);
	const shipping = Math.max(0, order.total - subtotal);

	return (
		<section className={styles.summaryCard}>
			<h2 className={styles.sectionTitle}>Order summary</h2>

			<div className={styles.summaryRows}>
				<div className={styles.summaryRow}>
					<span>Subtotal</span>
					<span>{formatVndPrice(subtotal)}</span>
				</div>
				<div className={styles.summaryRow}>
					<span>
						Shipping
						{shipping === 0 && (
							<span className={styles.freeTag}> · Free</span>
						)}
					</span>
					<span>{formatVndPrice(shipping)}</span>
				</div>
			</div>

			<div className={styles.summaryDivider} />

			<div className={styles.summaryTotal}>
				<span>Total</span>
				<span>{formatVndPrice(order.total)}</span>
			</div>
		</section>
	);
}

export function OrderDetailView({ orderId }: { orderId: string }) {
	const { status, hydrate } = useAuthStore();
	const inboxRevision = useNotificationStore((state) => state.revision);
	const [state, setState] = useState<DetailState>({ status: "loading" });
	const [reloadKey, setReloadKey] = useState(0);

	useEffect(() => {
		void hydrate();
	}, [hydrate]);

	useEffect(() => {
		if (status !== "authenticated") {
			return;
		}

		let active = true;
		let requestPending = false;
		let lastKnownStatus: OrderStatus | undefined;
		let pollTimer: number | undefined;
		const load = async () => {
			if (requestPending) return;
			requestPending = true;
			let nextStatus: OrderStatus | undefined;
			try {
				const order = await getOrder(orderId);
				if (active) {
					setState({ status: "ready", order });
					nextStatus = order.status;
					lastKnownStatus = order.status;
				}
			} catch (error: unknown) {
				if (active && error instanceof ApiError && error.status === 404) {
					lastKnownStatus = undefined;
					setState({ status: "not-found" });
				} else if (active && lastKnownStatus === undefined) {
					setState({ status: "error", message: getAuthErrorMessage(error) });
				}
			} finally {
				requestPending = false;
			}

			const statusToPoll = nextStatus ?? lastKnownStatus;
			if (active && statusToPoll && ["PENDING", "CONFIRMED", "SHIPPING"].includes(statusToPoll)
				&& document.visibilityState === "visible") {
				pollTimer = window.setTimeout(() => void load(), 2000);
			}
		};
		const onVisibilityChange = () => {
			if (document.visibilityState === "visible") {
				if (pollTimer !== undefined) window.clearTimeout(pollTimer);
				void load();
			}
		};

		void load();
		document.addEventListener("visibilitychange", onVisibilityChange);
		return () => {
			active = false;
			if (pollTimer !== undefined) window.clearTimeout(pollTimer);
			document.removeEventListener("visibilitychange", onVisibilityChange);
		};
	}, [status, orderId, reloadKey, inboxRevision]);

	function retry() {
		setState({ status: "loading" });
		setReloadKey((current) => current + 1);
	}

	if (
		status === "loading" ||
		(status === "authenticated" && state.status === "loading")
	) {
		return (
			<PageFrame>
				<LoadingState
					className={styles.stateCard}
					rows={6}
					label="Loading order details"
				/>
			</PageFrame>
		);
	}

	if (status === "anonymous") {
		return (
			<PageFrame>
				<EmptyState
					className={styles.stateCard}
					title="Sign in to view this order"
					description="Order details are tied to your account."
					action={
						<Button type="primary" href="/login">
							Log In
						</Button>
					}
				/>
			</PageFrame>
		);
	}

	if (state.status === "not-found") {
		return (
			<PageFrame>
				<EmptyState
					className={styles.stateCard}
					title="Order not found"
					description="This order does not exist or belongs to another account."
					action={
						<Button href="/account/orders">Back to My Orders</Button>
					}
				/>
			</PageFrame>
		);
	}

	if (state.status === "error") {
		return (
			<PageFrame>
				<ErrorState
					className={styles.stateCard}
					title="Could not load this order"
					description={state.message}
					onRetry={retry}
				/>
			</PageFrame>
		);
	}

	if (state.status === "loading") {
		return (
			<PageFrame>
				<LoadingState
					className={styles.stateCard}
					rows={6}
					label="Loading order details"
				/>
			</PageFrame>
		);
	}

	const { order } = state;
	const shipment = SHIPMENT_COPY[order.status];
	const lastUpdated = formatDate(order.updatedAt);
	const placedOn = formatDate(order.createdAt);
	const fact = orderFact(order);

	return (
		<PageFrame>
			<div className={styles.reference}>
				<h2 className={styles.orderId}>Order #{order.orderId}</h2>
				<span className={styles.status} data-status={order.status}>
					<span className={styles.statusDot} aria-hidden="true" />
					{ORDER_STATUS_COPY[order.status]}
				</span>
				<p className={styles.placedOn}>
					{placedOn ? `Placed on ${placedOn}` : "Date unavailable"}
				</p>
			</div>

			<div className={styles.layout}>
				<div className={styles.mainCard}>
					<section>
						<h2 className={styles.sectionTitle}>Order status</h2>
						{fact && <p className={styles.paymentNote}>{fact}</p>}
						{order.status === "CANCELLED" ? (
							<p className={styles.cancelledNote}>
								This order was cancelled
								{lastUpdated ? ` on ${lastUpdated}` : ""}.
							</p>
						) : (
							<DeliveryTimeline order={order} />
						)}
					</section>

					<RefundPanel
						order={order}
						onUpdated={(updated) => setState({ status: "ready", order: updated })}
					/>

					<div className={styles.divider} />
					<OrderItems key={order.orderId} order={order} />

					<div className={styles.divider} />
					<DeliveryAndPayment order={order} />
				</div>

				<div className={styles.side}>
					<section className={styles.shipmentCard}>
						<div className={styles.shipmentHead}>
							<TruckOutlined
								className={styles.shipmentIcon}
								aria-hidden="true"
							/>
							<div>
								<h2 className={styles.shipmentTitle}>{shipment.title}</h2>
								<p className={styles.shipmentText}>{shipment.text}</p>
							</div>
						</div>

						<p className={styles.shipmentMeta}>
							{lastUpdated
								? `Last updated ${lastUpdated}`
								: "No delivery updates yet"}
						</p>

						<Link href="/faq" className={styles.shipmentAction}>
							<CustomerServiceOutlined aria-hidden="true" />
							Contact Support
						</Link>
					</section>

					<OrderSummary order={order} />
				</div>
			</div>

			<div className={styles.support}>
				<QuestionCircleOutlined
					className={styles.supportIcon}
					aria-hidden="true"
				/>
				<p className={styles.supportText}>
					Need a hand with an order?{" "}
					<Link href="/faq">Contact Support</Link>
				</p>
			</div>
		</PageFrame>
	);
}
