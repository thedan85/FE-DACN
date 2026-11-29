import { expect, it } from "vitest";

import type { RevenueForecast } from "../types";
import { buildForecastPaths, forecastTickIndexes } from "./forecast-chart";

function point(value: number, date: string): RevenueForecast["months"][number] {
	return { date, predicted: value, lower: value - 1, upper: value + 1 };
}

const threePoints = [
	point(10, "2026-11-01"),
	point(20, "2026-12-01"),
	point(30, "2027-01-01"),
];

it("maps predicted values to a 1000x100 line and rounds the scale up", () => {
	const { linePath, max } = buildForecastPaths(threePoints);

	expect(max).toBe(50);
	expect(linePath).toMatch(/^M0\.00,80\.00/);
	expect(linePath).toMatch(/L1000\.00,40\.00$/);
});

it("closes a confidence band from upper points forward and lower points back", () => {
	const { bandPath } = buildForecastPaths(threePoints);

	expect(bandPath).toContain("M0.00,78.00");
	expect(bandPath).toContain("L1000.00,38.00");
	expect(bandPath).toContain("L1000.00,42.00");
	expect(bandPath).toContain("L0.00,82.00");
	expect(bandPath.endsWith("Z")).toBe(true);
});

it("returns empty geometry for an empty forecast", () => {
	expect(buildForecastPaths([])).toEqual({ linePath: "", bandPath: "", max: 1 });
});

it("excludes points with inverted confidence intervals", () => {
	const inverted: RevenueForecast["months"][number] = {
		date: "2027-02-01",
		predicted: 10,
		lower: 30,
		upper: 20,
	};

	expect(buildForecastPaths([...threePoints, inverted])).toEqual(
		buildForecastPaths(threePoints),
	);
});

it("limits x-axis ticks to six while keeping the first and last month", () => {
	const ticks = forecastTickIndexes(12);

	expect(ticks.length).toBeLessThanOrEqual(6);
	expect(ticks[0]).toBe(0);
	expect(ticks[ticks.length - 1]).toBe(11);
});
