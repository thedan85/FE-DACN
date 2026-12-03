"use client";

import type { ReactNode } from "react";
import { ConfigProvider } from "antd";

import { designTokens } from "@/lib/design-tokens";
import styles from "./product-editor-theme.module.css";

const { admin, brandDeepTeal, danger, surfaceWhite } = designTokens.colors;

/**
 * Product-editor-only Ant Design theme refinement.
 *
 * Nested inside `AdminCatalogTheme` so it inherits all brand and semantic colors
 * while giving the Create / Edit product workspace refined 12px card surfaces,
 * lighter card headers, 40px controls with 8px radii, clearer form typography
 * hierarchy, and subtle teal focus states—without altering other admin pages.
 */
export function ProductEditorTheme({ children }: { children: ReactNode }) {
	return (
		<ConfigProvider
			card={{
				classNames: {
					root: styles.cardRoot,
					header: styles.cardHeader,
					title: styles.cardTitle,
					extra: styles.cardExtra,
					body: styles.cardBody,
				},
			}}
			segmented={{
				classNames: {
					root: styles.segmentedRoot,
					item: styles.segmentedItem,
					label: styles.segmentedLabel,
				},
			}}
			theme={{
				token: {
					controlHeight: 40,
					borderRadius: 8,
					borderRadiusLG: 12,
					borderRadiusSM: 6,
					colorBorder: admin.panelBorder,
					colorBorderSecondary: "rgba(223, 232, 228, 0.6)",
					colorTextPlaceholder: admin.panelTextMuted,
				},
				components: {
					Card: {
						borderRadiusLG: 12,
						headerFontSize: 15,
						headerHeight: 48,
						headerPadding: 24,
						bodyPadding: 24,
					},
					Form: {
						labelColor: admin.panelTextStrong,
						labelFontSize: 13,
						labelRequiredMarkColor: danger,
						verticalLabelPadding: "0 0 6px",
						itemMarginBottom: 20,
					},
					Input: {
						controlHeight: 40,
						borderRadius: 8,
						inputFontSize: 14,
						paddingBlock: 8,
						paddingInline: 12,
						hoverBorderColor: "#B7C9C3",
						activeBorderColor: admin.focusRing,
						activeShadow: "0 0 0 3px rgba(42, 157, 143, 0.14)",
					},
					Select: {
						controlHeight: 40,
						borderRadius: 8,
						hoverBorderColor: "#B7C9C3",
						activeBorderColor: admin.focusRing,
						activeOutlineColor: "rgba(42, 157, 143, 0.14)",
					},
					Button: {
						controlHeight: 40,
						controlHeightSM: 32,
						borderRadius: 8,
						borderRadiusSM: 8,
						fontWeight: 500,
						paddingInline: 16,
						defaultShadow: "none",
						primaryShadow: "none",
					},
					Segmented: {
						trackBg: admin.panelSurfaceSubtle,
						trackPadding: 4,
						itemSelectedBg: surfaceWhite,
						itemSelectedColor: brandDeepTeal,
						itemColor: admin.panelTextMuted,
						itemHoverColor: admin.panelTextStrong,
						itemHoverBg: "rgba(255, 255, 255, 0.55)",
					},
					Alert: {
						borderRadiusLG: 10,
					},
				},
			}}
		>
			{children}
		</ConfigProvider>
	);
}
