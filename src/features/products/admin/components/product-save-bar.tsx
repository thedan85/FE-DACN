"use client";

import type { ReactNode } from "react";
import { Typography } from "antd";

import styles from "./product-form-page.module.css";

const { Text } = Typography;

export type SaveBarTone = "idle" | "dirty" | "saving" | "saved" | "error";

type ProductSaveBarProps = {
	tone: SaveBarTone;
	statusText: string;
	children: ReactNode;
};

/**
 * Bottom action bar resting at the end of the product form.
 */
export function ProductSaveBar({
	tone,
	statusText,
	children,
}: ProductSaveBarProps) {
	return (
		<footer className={styles.saveBar}>
			<div className={styles.saveStatusGroup}>
				<span className={styles.saveDot} data-tone={tone} aria-hidden="true" />
				<Text type="secondary" className={styles.saveStatus} aria-live="polite">
					{statusText}
				</Text>
			</div>
			<div className={styles.saveActions}>{children}</div>
		</footer>
	);
}
