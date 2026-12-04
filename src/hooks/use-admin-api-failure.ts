"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { App } from "antd";
import {
	ADMIN_SESSION_REFRESHED_MESSAGE,
	adminAuthFailureFeedback,
	handleAdminAuthFailure,
} from "@/features/auth/admin/model/admin-auth-failure";
import {
	describeAdminApiFailure,
	type AdminApiFailure,
} from "@/lib/api/admin-api-error";

/**
 * Describes a rejected admin request and routes a 401/403 through the shared
 * auth helper, which revalidates the session before deciding to redirect.
 */
export function useAdminApiFailure() {
	const router = useRouter();
	const { message } = App.useApp();
	return useCallback(async (caught: unknown, fallback: string): Promise<AdminApiFailure> => {
		const failure = describeAdminApiFailure(caught, fallback);

		if (failure.kind === "session-expired" || failure.kind === "forbidden") {
			const outcome = await handleAdminAuthFailure(caught, router);

			// A 401 that rehydrated keeps the page, so it gets its own toast and
			// the refreshed copy: callers that render `failure.message` must not
			// claim the session ended while it is still usable.
			// A 401 that ended the session already redirected: no stale toast.
			if (outcome === "unauthorized") {
				const feedback = adminAuthFailureFeedback(outcome);
				if (feedback !== null) {
					message.warning(feedback);
					return { ...failure, message: ADMIN_SESSION_REFRESHED_MESSAGE };
				}
			}
		}

		return failure;
	}, [router, message]);
}
