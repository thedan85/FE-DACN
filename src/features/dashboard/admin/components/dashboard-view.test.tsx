import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { App } from "antd";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/client";
import { useAuthStore } from "@/stores/auth-store";

import {
	getDashboardSummary,
	getRevenueForecast,
	listRecentOrders,
} from "../api/dashboard.api";
import type { DashboardSummary, RevenueForecast } from "../types";
import { DashboardView } from "./dashboard-view";

const nav = vi.hoisted(() => ({
	replace: vi.fn(),
	router: { replace: vi.fn() },
}));

vi.mock("next/navigation", () => ({
	useRouter: () => nav.router,
	usePathname: () => "/admin/dashboard",
	useSearchParams: () => new URLSearchParams("days=30"),
}));

vi.mock("../api/dashboard.api", async (importOriginal) => {
	const actual = await importOriginal<typeof import("../api/dashboard.api")>();

	return {
		...actual,
		getDashboardSummary: vi.fn(),
		getRevenueForecast: vi.fn(),
		listRecentOrders: vi.fn(),
	};
});

const summary = {
	generatedAt: "2026-11-29T15:00:00Z",
	from: "2026-10-31",
	to: "2026-11-29",
	granularity: "DAY",
	revenue: { value: 4396000, previous: 7834000, changePct: -43.9 },
	orders: { value: 34, previous: 31, changePct: 9.7 },
	activeProducts: 122,
	lowStock: { threshold: 5, count: 2 },
	revenueSeries: [{ date: "2026-11-29", revenue: 100000, orders: 2 }],
	orderStatus: [{ status: "COMPLETED", count: 30 }],
	completionRate: { completed: 30, total: 34, pct: 88.2 },
	lowStockProducts: [],
} as DashboardSummary;

const forecast = {
	generatedAt: "2026-11-23T20:42:20+07:00",
	model: "Prophet",
	trainingMonths: 36,
	holdoutMonths: 6,
	mae: 167965.57,
	mape: 2.13,
	months: [
		{
			date: "2026-11-01",
			predicted: 10356310.87,
			lower: 10197397.56,
			upper: 10526834.04,
		},
		{
			date: "2026-12-01",
			predicted: 10277874.56,
			lower: 10122630.94,
			upper: 10439602.75,
		},
	],
	annual: [
		{
			year: 2026,
			months: 2,
			predicted: 20634185.43,
			lower: 20320028.5,
			upper: 20966436.79,
		},
	],
} as RevenueForecast;

const orders = { content: [], page: 0, size: 6, totalElements: 0, totalPages: 0 };

beforeEach(() => {
	vi.mocked(listRecentOrders).mockResolvedValue(orders as never);
	vi.stubGlobal(
		"matchMedia",
		vi.fn().mockReturnValue({
			matches: false,
			addListener() {},
			removeListener() {},
			addEventListener() {},
			removeEventListener() {},
		}),
	);
	class ResizeObserverStub {
		observe() {}
		unobserve() {}
		disconnect() {}
	}
	vi.stubGlobal("ResizeObserver", ResizeObserverStub);
	useAuthStore.setState({
		status: "authenticated",
		user: {
			userId: "USR_ADMIN",
			email: "admin@example.com",
			name: "Admin",
			phone: null,
			address: null,
			roleCode: "admin",
			roleName: "Admin",
			permissions: ["order:read"],
		},
	} as never);
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

function renderDashboard() {
	return render(
		<App>
			<DashboardView />
		</App>,
	);
}

it("renders the forecast panel next to the dashboard summary", async () => {
	vi.mocked(getDashboardSummary).mockResolvedValue(summary);
	vi.mocked(getRevenueForecast).mockResolvedValue(forecast);

	renderDashboard();

	await waitFor(() => {
		expect(screen.getByRole("heading", { name: "Revenue forecast" })).toBeTruthy();
	});
	expect(screen.getByText("Nov")).toBeTruthy();
	expect(screen.getAllByRole("heading", { name: "Revenue" }).length).toBeGreaterThan(0);
});

it("keeps the summary visible when the forecast request fails", async () => {
	vi.mocked(getDashboardSummary).mockResolvedValue(summary);
	vi.mocked(getRevenueForecast).mockRejectedValue(new ApiError("503", 503));

	renderDashboard();

	await waitFor(() => {
		expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
	});
	expect(screen.getAllByRole("heading", { name: "Revenue" }).length).toBeGreaterThan(0);
});

it("keeps the forecast visible when the summary request fails", async () => {
	vi.mocked(getDashboardSummary).mockRejectedValue(new ApiError("500", 500));
	vi.mocked(getRevenueForecast).mockResolvedValue(forecast);

	renderDashboard();

	await waitFor(() => {
		expect(screen.getByRole("heading", { name: "Revenue forecast" })).toBeTruthy();
	});
	expect(screen.getByText("Nov")).toBeTruthy();
});
