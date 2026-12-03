"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { isCompanyAccount } from "@/features/auth/model/access";
import { useAuthStore } from "@/stores/auth-store";

type AuthenticatedRedirectProps = {
	children: ReactNode;
};

/**
 * Keeps a signed-in user off the login screens.
 *
 * The access token lives in memory only, so a full page load has no session
 * until the refresh cookie is exchanged. `hydrate()` performs that exchange;
 * rendering nothing until it resolves avoids showing the form to a user who
 * is already signed in.
 */
export function AuthenticatedRedirect({ children }: AuthenticatedRedirectProps) {
	const router = useRouter();
	const status = useAuthStore((state) => state.status);
	const user = useAuthStore((state) => state.user);
	const hydrate = useAuthStore((state) => state.hydrate);

	useEffect(() => {
		void hydrate();
	}, [hydrate]);

	const destination = isCompanyAccount(user) ? "/admin/dashboard" : "/";

	useEffect(() => {
		if (status === "authenticated") {
			router.replace(destination);
		}
	}, [status, destination, router]);

	if (status !== "anonymous") {
		return null;
	}

	return <>{children}</>;
}
