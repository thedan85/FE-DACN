"use client";

import { useRef, useState } from "react";
import { Alert, Button, Form, Input, Modal, Rate } from "antd";

import { getAuthErrorMessage } from "@/features/auth/api/auth.api";
import type { Review } from "@/features/products/types";
import { createReview } from "@/features/reviews/storefront/api/reviews.api";
import { ApiError } from "@/lib/api/client";
import styles from "./order-detail-view.module.css";

type ReviewInput = { rating: number; comment: string };

export function OrderItemReview({
	variantId, name, review, onSubmitted,
}: {
	variantId: string;
	name: string;
	review?: Review;
	onSubmitted: (review: Review) => void;
}) {
	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [duplicate, setDuplicate] = useState(false);
	const submitting = useRef(false);
	const [form] = Form.useForm<ReviewInput>();

	async function submit(values: ReviewInput) {
		if (submitting.current || duplicate) return;
		submitting.current = true;
		setPending(true);
		setError(null);
		try {
			const saved = await createReview(variantId, {
				rating: values.rating,
				comment: values.comment.trim(),
			});
			onSubmitted(saved);
			setOpen(false);
		} catch (error: unknown) {
			const isDuplicate = error instanceof ApiError && error.status === 409;
			setDuplicate(isDuplicate);
			setError(isDuplicate
				? "You have already reviewed this item. Only one review per variant is allowed."
				: getAuthErrorMessage(error));
		} finally {
			submitting.current = false;
			setPending(false);
		}
	}

	if (review) {
		return (
			<div className={styles.itemReview} role="status">
				<strong>Your review</strong>
				<Rate disabled value={review.rating} aria-label={`Your rating: ${review.rating} out of 5`} />
				<p className={styles.reviewComment}>{review.comment}</p>
			</div>
		);
	}

	return (
		<>
			<Button className={styles.reviewButton} size="small" aria-label={`Write review for ${name}`} onClick={() => setOpen(true)}>
				Write review
			</Button>
			<Modal
				title={`Review ${name}`}
				open={open}
				onCancel={() => { if (!pending) setOpen(false); }}
				onOk={() => form.submit()}
				okText="Submit review"
				okButtonProps={{ disabled: duplicate }}
				confirmLoading={pending}
				cancelButtonProps={{ disabled: pending }}
				closable={!pending}
				keyboard={!pending}
				mask={{ closable: !pending }}
				destroyOnHidden
			>
				{error && <Alert type="error" title={error} showIcon />}
				<Form<ReviewInput> form={form} layout="vertical" disabled={pending || duplicate} onFinish={submit} clearOnDestroy>
					<div role="radiogroup" aria-label="Rating">
						<Form.Item name="rating" label="Rating" rules={[{ required: true, type: "number", min: 1, max: 5, message: "Choose a rating from 1 to 5." }]}>
							<Rate aria-label="Rating" />
						</Form.Item>
					</div>
					<Form.Item name="comment" label="Comment" rules={[{ required: true, whitespace: true, message: "Write a comment." }]}>
						<Input.TextArea rows={4} />
					</Form.Item>
				</Form>
			</Modal>
		</>
	);
}
