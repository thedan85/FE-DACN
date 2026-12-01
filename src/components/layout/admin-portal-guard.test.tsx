import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MeData } from "@/features/auth/types";

const harness = vi.hoisted(() => ({
	state: {} as Record<string, unknown>,
	token: null as string | null,
	revalidate: vi.fn(),
	replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: harness.replace }),
}));

vi.mock("@/stores/auth-store", () => ({
	useAuthStore: Object.assign(
		(selector?: (state: Record<string, unknown>) => unknown) =>
			selector ? selector(harness.state) : harness.state,
		{ getState: () => harness.state },
	),
}));

vi.mock("@/features/auth/session", () => ({
	getAccessToken: () => harness.token,
}));

import { AdminPortalGuard } from "./admin-portal-guard";

const admin: MeData = {
	userId: "USR_ADMIN",
	email: "admin@example.com",
	name: "Admin",
	phone: null,
	address: null,
	roleCode: "admin",
	roleName: "Admin",
	permissions: [],
	hasPassword: true,
};

function setState(overrides: Record<string, unknown> = {}) {
	harness.state = {
		user: admin,
		status: "authenticated",
		sessionReady: true,
		revalidate: harness.revalidate,
		...overrides,
	};
}

describe("AdminPortalGuard", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		harness.token = "access-token";
		setState();
		harness.revalidate.mockResolvedValue(undefined);
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("renders the portal only after a confirmed company session", async () => {
		render(
			<AdminPortalGuard>
				<div>protected content</div>
			</AdminPortalGuard>,
		);

		expect(await screen.findByText("protected content")).toBeTruthy();
		expect(harness.replace).not.toHaveBeenCalled();
	});

	it("does not render the portal when the check resolves without an access token", async () => {
		harness.token = null;
		render(
			<AdminPortalGuard>
				<div>protected content</div>
			</AdminPortalGuard>,
		);

		expect(await screen.findByLabelText("Checking your session")).toBeTruthy();
		expect(screen.queryByText("protected content")).toBeNull();
		await waitFor(() => {
			expect(harness.replace).toHaveBeenCalledWith("/admin/login");
		});
	});

	it("fails closed when the session check times out", async () => {
		vi.useFakeTimers();
		harness.revalidate.mockImplementation(() => new Promise<void>(() => undefined));

		render(
			<AdminPortalGuard>
				<div>protected content</div>
			</AdminPortalGuard>,
		);

		await act(async () => {
			vi.advanceTimersByTime(10_000);
		});

		expect(screen.queryAllByText("protected content")).toHaveLength(0);
		expect(harness.replace).toHaveBeenCalledWith("/admin/login");
	});
});
