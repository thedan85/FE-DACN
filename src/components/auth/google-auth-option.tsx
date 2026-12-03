"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { Divider } from "@/components/auth/auth-controls";
import { getAuthErrorMessage, loginWithGoogle } from "@/features/auth/api/auth.api";
import { safeReturnPath } from "@/features/auth/storefront/model/redirect";
import { setAccessToken } from "@/features/auth/session";
import { getPublicEnv } from "@/lib/env";
import { useAuthStore } from "@/stores/auth-store";
import styles from "./google-auth-option.module.css";

type GoogleCredentialResponse = { credential?: string };

type GoogleAccountsId = {
	initialize: (config: {
		client_id: string;
		callback: (response: GoogleCredentialResponse) => void;
		ux_mode?: "popup" | "redirect";
	}) => void;
	renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
};

declare global {
	interface Window {
		google?: { accounts: { id: GoogleAccountsId } };
	}
}

type Props = {
	text: "signin_with" | "signup_with";
	onError: (message: string) => void;
	disabled?: boolean;
	/** Same-origin page to open after sign-in. */
	returnTo?: string;
};

export function GoogleAuthOption(props: Props) {
	const clientId = getPublicEnv().NEXT_PUBLIC_GOOGLE_CLIENT_ID;
	if (!clientId) {
		return null;
	}
	return <GoogleAuthOptionInner clientId={clientId} {...props} />;
}

function GoogleAuthOptionInner({
	clientId,
	text,
	onError,
	disabled = false,
	returnTo,
}: Props & { clientId: string }) {
	const router = useRouter();
	const buttonRef = useRef<HTMLDivElement>(null);
	const disabledRef = useRef(disabled);
	const [pending, setPending] = useState(false);

	// The GIS callback is registered once; read the latest value through a ref.
	useEffect(() => {
		disabledRef.current = disabled;
	}, [disabled]);

	async function handleCredential(response: GoogleCredentialResponse) {
		if (disabledRef.current) {
			onError("Please accept the terms before continuing with Google.");
			return;
		}
		if (!response.credential) {
			onError("Google sign-in was cancelled.");
			return;
		}

		setPending(true);
		try {
			const data = await loginWithGoogle(response.credential);
			setAccessToken(data.accessToken);
			useAuthStore.getState().setUser(data.user);

			router.replace(safeReturnPath(returnTo));
		} catch (error) {
			onError(getAuthErrorMessage(error));
		} finally {
			setPending(false);
		}
	}

	function renderButton() {
		const container = buttonRef.current;
		if (!container || !window.google) {
			return;
		}

		container.replaceChildren();
		window.google.accounts.id.initialize({
			client_id: clientId,
			callback: handleCredential,
			ux_mode: "popup",
		});
		window.google.accounts.id.renderButton(container, {
			type: "standard",
			theme: "outline",
			shape: "pill",
			size: "large",
			text,
			width: Math.min(container.clientWidth || 360, 400),
		});
	}

	return (
		<>
			<Divider />
			<div
				ref={buttonRef}
				className={styles.gsi}
				aria-busy={pending || disabled}
				inert={pending || disabled}
			/>
			<Script
				src="https://accounts.google.com/gsi/client"
				strategy="afterInteractive"
				onReady={renderButton}
				onError={() => onError("Google sign-in could not load. Check your connection or any ad blocker.")}
			/>
		</>
	);
}
