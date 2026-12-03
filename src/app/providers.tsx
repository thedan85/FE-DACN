
"use client";

import type { PropsWithChildren } from "react";
import { App, ConfigProvider, theme } from "antd";
import { designTokens } from "@/lib/design-tokens";
import { RealtimeProvider } from "@/features/realtime/components/realtime-provider";
import { NotificationsProvider } from "@/features/notifications/components/notifications-provider";

const { colors, typography, radius } = designTokens;

const antdTheme = {
	algorithm: theme.defaultAlgorithm,

	token: {
		colorPrimary: colors.brandDeepTeal,
		// The generated light tints from a deep primary are grey; supply the teal
		// steps antd uses for filled buttons, selected rows, and info alerts.
		colorPrimaryBg: colors.primarySurface,
		colorPrimaryBgHover: colors.primarySurfaceHover,
		colorInfoBg: colors.primarySurface,
		colorInfoBgHover: colors.primarySurfaceHover,
		colorInfo: colors.brandDeepTeal,

		colorText: colors.textHeading,
		colorTextSecondary: colors.textBody,
		colorTextPlaceholder: colors.textPlaceholder,

		colorBgLayout: colors.surfacePage,
		colorBgContainer: colors.surfaceWhite,

		colorBorder: colors.borderLight,
		colorBorderSecondary: colors.borderSubtle,

		colorLink: colors.brandDeepTeal,
		colorLinkHover: colors.brandDarkTeal,

		fontFamily: typography.fontFamily,
		fontSize: typography.bodyCompact.fontSize,
		fontSizeHeading1: typography.hero.fontSize,
		fontSizeHeading2: typography.sectionHeading.fontSize,
		fontSizeHeading3: typography.categoryHeading.fontSize,
		fontWeightStrong: typography.weight.bold,

		lineHeight: typography.bodyCompact.lineHeight / typography.bodyCompact.fontSize,
		lineHeightHeading1: typography.hero.lineHeight / typography.hero.fontSize,
		lineHeightHeading2:
			typography.sectionHeading.lineHeight / typography.sectionHeading.fontSize,
		lineHeightHeading3:
			typography.categoryHeading.lineHeight / typography.categoryHeading.fontSize,

		borderRadius: radius.icon,
		controlHeight: 44,
	},

	components: {
		Button: {
			borderRadius: radius.pill,
			controlHeight: 44,
			fontWeight: typography.weight.semibold,
			primaryShadow: "none",
		},

		Card: {
			borderRadiusLG: radius.card,
		},

		Input: {
			activeShadow: `0 0 0 2px ${colors.brandDeepTeal}33`,
		},

		Select: {
			activeOutlineColor: `${colors.brandDeepTeal}33`,
		},
	},
};

export default function Providers({ children }: PropsWithChildren) {
	return (
		<ConfigProvider theme={antdTheme}>
			<App>
				<RealtimeProvider />
				<NotificationsProvider />
				{children}
			</App>
		</ConfigProvider>
	);
}