"use client";

import { useState } from "react";
import { Alert, App, Button, Input, Modal, Tag } from "antd";
import Link from "next/link";

import { getAuthErrorMessage } from "@/features/auth/api/auth.api";
import { formatDate } from "@/features/products/storefront/model/product-format";
import { ApiError } from "@/lib/api/client";

import { getOrder, requestRefund } from "../../api/orders.api";
import type { OrderView } from "../../types";
import styles from "./refund-panel.module.css";

const MIN_REASON_LENGTH = 10;
const MAX_REASON_LENGTH = 1000;

type RefundPanelProps = {
	order: OrderView;
	onUpdated: (order: OrderView) => void;
};

export function RefundPanel({ order, onUpdated }: RefundPanelProps) {
	const { message } = App.useApp();
	const [open, setOpen] = useState(false);
	const [reason, setReason] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const refund = order.refund;

	function close() {
		setOpen(false);
		setReason("");
		setError(null);
	}

	async function submit() {
		if (submitting) return;
		const trimmed = reason.trim();

		if (trimmed.length < MIN_REASON_LENGTH) {
			setError(`Enter at least ${MIN_REASON_LENGTH} characters.`);
			return;
		}

		setSubmitting(true);
		setError(null);

		try {
			const updated = await requestRefund(order.orderId, trimmed);
			onUpdated(updated);
			message.success("Refund request sent.");
			close();
		} catch (caught) {
			if (caught instanceof ApiError && caught.status === 409) {
				try {
					const fresh = await getOrder(order.orderId);
					onUpdated(fresh);
					message.error(caught.message);
					close();
				} catch (refreshError) {
					setError(getAuthErrorMessage(refreshError));
				}
			} else {
				setError(getAuthErrorMessage(caught));
			}
		} finally {
			setSubmitting(false);
		}
	}

	if (order.status === "REFUND_REQUESTED") {
		return (
			<section className={styles.panel}>
				<Tag>Refund requested</Tag>
				<p className={styles.copy}>You asked for a refund. We will review it and update this order.</p>
				<p className={styles.label}>Your reason</p>
				<p className={styles.reason}>{refund?.reason ?? "Reason unavailable."}</p>
				<p className={styles.meta}>
					Requested {formatDate(refund?.requestedAt) ?? "date unavailable"}.
				</p>
			</section>
		);
	}

	if (order.status === "REFUNDED") {
		return (
			<section className={styles.panel}>
				<Tag>Refund approved</Tag>
				<p className={styles.copy}>The store approved your refund request.</p>
				<p className={styles.meta}>
					Decided {formatDate(refund?.decidedAt) ?? "date unavailable"}.
				</p>
			</section>
		);
	}

	if (refund?.status === "REJECTED") {
		return (
			<section className={styles.panel}>
				<Tag>Refund request was rejected</Tag>
				<p className={styles.copy}>
					The store did not approve this refund request. One request per order is allowed.
				</p>
				<p className={styles.meta}>
					Decided {formatDate(refund.decidedAt) ?? "date unavailable"}.
				</p>
				<Link href="/contact" className={styles.contactLink}>
					Contact support
				</Link>
			</section>
		);
	}

	if (order.status !== "COMPLETED" || refund !== null) {
		return null;
	}

	return (
		<section className={styles.panel}>
			<p className={styles.copy}>
				Something not right with your delivery? Tell us why you want a refund.
			</p>
			<Button type="primary" onClick={() => setOpen(true)}>
				Request refund
			</Button>

			<Modal
				open={open}
				title="Request refund"
				okText="Send refund request"
				onOk={() => void submit()}
				onCancel={() => { if (!submitting) close(); }}
				confirmLoading={submitting}
				okButtonProps={{ disabled: submitting }}
				cancelButtonProps={{ disabled: submitting }}
				closable={!submitting}
				mask={{ closable: !submitting }}
				keyboard={!submitting}
				destroyOnHidden
			>
				<p className={styles.copy}>
					Tell us what went wrong. Your reason is sent to the store for review.
				</p>
				<Input.TextArea
					aria-label="Reason for refund"
					value={reason}
					onChange={(event) => {
						setReason(event.target.value);
						setError(null);
					}}
					maxLength={MAX_REASON_LENGTH}
					showCount
					autoSize={{ minRows: 4, maxRows: 8 }}
					disabled={submitting}
					status={error ? "error" : undefined}
				/>
				{error && <Alert className={styles.error} type="error" title={error} />}
			</Modal>
		</section>
	);
}
