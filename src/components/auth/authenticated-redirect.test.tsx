import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MeData } from "@/features/auth/types";

const harness = vi.hoisted(() => ({
	state: {} as Record<string, unknown>,
	replace: vi.fn(),
	hydrate: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace: harness.replace }),
}));

vi.mock("@/stores/auth-store", () => ({
	useAuthStore: (selector: (state: Record<string, unknown>) => unknown) =>
		selector(harness.state),
}));

import { AuthenticatedRedirect } from "./authenticated-redirect";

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

const customer: MeData = {
	...admin,
	userId: "USR_CUSTOMER",
	email: "customer@example.com",
	name: "Customer",
	roleCode: "customer",
	roleName: "Customer",
};

function setState(overrides: Record<string, unknown> = {}) {
	harness.state = {
		status: "anonymous",
		user: null,
		hydrate: harness.hydrate,
		...overrides,
	};
}

describe("AuthenticatedRedirect", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		harness.hydrate.mockResolvedValue(undefined);
	});

	afterEach(() => {
		cleanup();
	});

	it("renders the login form for an anonymous visitor and hydrates once", async () => {
		setState();

		render(
			<AuthenticatedRedirect>
				<div>login form</div>
			</AuthenticatedRedirect>,
		);

		expect(await screen.findByText("login form")).toBeTruthy();
		expect(harness.hydrate).toHaveBeenCalledTimes(1);
		expect(harness.replace).not.toHaveBeenCalled();
	});

	it("sends an authenticated company account to the admin dashboard", async () => {
		setState({ status: "authenticated", user: admin });

		render(
			<AuthenticatedRedirect>
				<div>login form</div>
			</AuthenticatedRedirect>,
		);

		await waitFor(() => {
			expect(harness.replace).toHaveBeenCalledWith("/admin/dashboard");
		});
		expect(screen.queryByText("login form")).toBeNull();
	});

	it("sends an authenticated customer to the storefront home", async () => {
		setState({ status: "authenticated", user: customer });

		render(
			<AuthenticatedRedirect>
				<div>login form</div>
			</AuthenticatedRedirect>,
		);

		await waitFor(() => {
			expect(harness.replace).toHaveBeenCalledWith("/");
		});
	});

	it("renders nothing while the session is still loading", () => {
		setState({ status: "loading", user: null });

		render(
			<AuthenticatedRedirect>
				<div>login form</div>
			</AuthenticatedRedirect>,
		);

		expect(screen.queryByText("login form")).toBeNull();
		expect(harness.replace).not.toHaveBeenCalled();
	});
});
