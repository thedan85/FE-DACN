import { afterEach, expect, it, vi } from "vitest";

import { RevenueForecastResponseSchema } from "../schema/dashboard.schema";
import { DASHBOARD_RANGES, getRevenueForecast, parseDashboardRange } from "./dashboard.api";

vi.mock("@/features/auth/session", () => ({
	getAuthHeaders: () => ({ Authorization: "Bearer test-token" }),
}));

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

/**
 * The dashboard's URL carries the selected window. Only the backend's three
 * accepted values may reach it — anything else is a 400 — so a hand-edited or
 * stale link falls back to 30 days instead.
 */

it("accepts exactly the backend's three windows", () => {
	expect(DASHBOARD_RANGES).toEqual([7, 30, 90]);
	expect(parseDashboardRange("7")).toBe(7);
	expect(parseDashboardRange("30")).toBe(30);
	expect(parseDashboardRange("90")).toBe(90);
});

it("falls back to 30 days for missing or unknown values", () => {
	expect(parseDashboardRange(null)).toBe(30);
	expect(parseDashboardRange(undefined)).toBe(30);
	expect(parseDashboardRange("")).toBe(30);
	expect(parseDashboardRange("14")).toBe(30);
	expect(parseDashboardRange("nonsense")).toBe(30);
});

const forecastFixture = {
	generatedAt: "2026-11-23T20:42:20+07:00",
	model: "Prophet",
	trainingMonths: 36,
	holdoutMonths: 6,
	mae: 167965.57,
	mape: 2.13,
	months: Array.from({ length: 12 }, (_, index) =>
		index === 0
			? {
					date: "2026-11-01",
					predicted: 10356310.87,
					lower: 10197397.56,
					upper: 10526834.04,
				}
			: {
					date: `2026-12-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
					predicted: 10000000,
					lower: 9000000,
					upper: 11000000,
				},
	),
	annual: [
		{
			year: 2026,
			months: 2,
			predicted: 20634185.43,
			lower: 20320028.5,
			upper: 20966436.79,
		},
		{
			year: 2027,
			months: 10,
			predicted: 85421577.91,
			lower: 83740857.8,
			upper: 87128284.84,
		},
	],
};

it("parses the revenue forecast response envelope", () => {
	const parsed = RevenueForecastResponseSchema.safeParse({
		code: 200,
		message: "OK",
		data: forecastFixture,
	});

	expect(parsed.success).toBe(true);
	if (parsed.success) {
		expect(parsed.data.data.months[0]).toEqual({
			date: "2026-11-01",
			predicted: 10356310.87,
			lower: 10197397.56,
			upper: 10526834.04,
		});
	}
});

it.each([
	{ mape: undefined },
	{ months: [{ date: "not-a-date", predicted: 1, lower: 0, upper: 2 }] },
])("rejects a malformed revenue forecast payload: %j", (patch) => {
	const data = { ...forecastFixture, ...patch };

	expect(RevenueForecastResponseSchema.safeParse({ code: 200, message: "OK", data }).success).toBe(false);
});

it("fetches the forecast from the admin endpoint with the auth header", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetchMock = vi.fn().mockResolvedValue(
		new Response(JSON.stringify({ code: 200, message: "OK", data: forecastFixture })),
	);
	vi.stubGlobal("fetch", fetchMock);

	expect(await getRevenueForecast()).toEqual(forecastFixture);
	expect(fetchMock).toHaveBeenCalledTimes(1);
	const [url, init] = fetchMock.mock.calls[0];
	expect(String(url)).toBe("http://localhost:8080/api/v1/admin/dashboard/forecast");
	expect(init.headers.get("Authorization")).toBe("Bearer test-token");
});
