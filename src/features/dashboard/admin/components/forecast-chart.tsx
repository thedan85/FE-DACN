"use client";

import { useMemo } from "react";

import { formatVndPrice } from "@/features/products/storefront/model/product-format";

import type { RevenueForecast } from "../types";
import styles from "./dashboard-view.module.css";

type MonthPoint = RevenueForecast["months"][number];

const compactFormatter = new Intl.NumberFormat("vi-VN", {
	maximumFractionDigits: 1,
});

const monthFormatter = new Intl.DateTimeFormat("en-US", {
	month: "short",
	timeZone: "Asia/Ho_Chi_Minh",
});

function compactVnd(value: number): string {
	if (value >= 1_000_000_000) {
		return `${compactFormatter.format(value / 1_000_000_000)} tỷ`;
	}
	if (value >= 1_000_000) {
		return `${compactFormatter.format(value / 1_000_000)} tr`;
	}
	if (value >= 1_000) {
		return `${compactFormatter.format(value / 1_000)}k`;
	}

	return String(Math.round(value));
}

function niceCeiling(value: number): number {
	const magnitude = 10 ** Math.floor(Math.log10(value));
	const normalized = value / magnitude;
	const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;

	return step * magnitude;
}

function isValidPoint(point: MonthPoint): boolean {
	return (
		!Number.isNaN(Date.parse(point.date)) &&
		Number.isFinite(point.predicted) &&
		Number.isFinite(point.lower) &&
		Number.isFinite(point.upper) &&
		point.lower <= point.predicted &&
		point.predicted <= point.upper
	);
}

/** Pure SVG geometry: predicted line plus a closed lower/upper confidence band. */
export function buildForecastPaths(months: MonthPoint[]): {
	linePath: string;
	bandPath: string;
	max: number;
} {
	const points = months.filter(isValidPoint);
	if (points.length === 0) {
		return { linePath: "", bandPath: "", max: 1 };
	}

	const max = niceCeiling(Math.max(...points.map((point) => point.upper), 1));
	const x = (index: number) =>
		points.length === 1 ? 500 : (index / (points.length - 1)) * 1000;
	const y = (value: number) => 100 - (value / max) * 100;
	const coordinates = (index: number, value: number) =>
		`${x(index).toFixed(2)},${y(value).toFixed(2)}`;

	const linePath = points
		.map((point, index) =>
			`${index === 0 ? "M" : "L"}${coordinates(index, point.predicted)}`,
		)
		.join(" ");

	const upper = points.map((point, index) =>
		`${index === 0 ? "M" : "L"}${coordinates(index, point.upper)}`,
	);
	const lower = points
		.map((point, index) =>
			`L${coordinates(index, point.lower)}`,
		)
		.reverse();

	return {
		linePath,
		bandPath: `${[...upper, ...lower].join(" ")} Z`,
		max,
	};
}

/** Keeps month labels readable: first, last, and evenly spaced ticks between. */
export function forecastTickIndexes(length: number, desired = 6): number[] {
	if (length <= 0) {
		return [];
	}
	if (length <= desired) {
		return Array.from({ length }, (_, index) => index);
	}

	const indexes = new Set<number>();
	for (let index = 0; index < desired; index += 1) {
		indexes.add(Math.round((index * (length - 1)) / (desired - 1)));
	}

	return [...indexes];
}

function monthLabel(date: string): string {
	const parsed = new Date(date);

	return Number.isNaN(parsed.getTime()) ? "" : monthFormatter.format(parsed);
}

export function ForecastChart({ forecast }: { forecast: RevenueForecast }) {
	const { linePath, bandPath, max } = useMemo(
		() => buildForecastPaths(forecast.months),
		[forecast.months],
	);
	const ticks = useMemo(
		() => forecastTickIndexes(forecast.months.length),
		[forecast.months.length],
	);
	const mape = forecast.mape === null ? "—" : `${forecast.mape.toFixed(2)}%`;

	return (
		<section
			className={`${styles.panel} ${styles.forecastPanel}`}
			aria-labelledby="forecast-chart-title"
		>
			<div className={styles.panelHeader}>
				<div className={styles.panelTitleBlock}>
					<h2 id="forecast-chart-title" className={styles.panelTitle}>
						Revenue forecast
					</h2>
					<p className={styles.panelSubtitle}>
						{forecast.model} · {forecast.trainingMonths}m training ·{" "}
						{forecast.holdoutMonths}m holdout
					</p>
				</div>
			</div>

			<p className={styles.forecastMetrics}>
				MAE {formatVndPrice(forecast.mae)} · MAPE {mape} · Generated{" "}
				{new Intl.DateTimeFormat("en-GB", {
					day: "numeric",
					month: "short",
					year: "numeric",
					timeZone: "Asia/Ho_Chi_Minh",
				}).format(new Date(forecast.generatedAt))}
			</p>

			{linePath ? (
				<div
					className={styles.chart}
					role="img"
					aria-label={`Prophet revenue forecast for the next ${forecast.months.length} months.`}
				>
					<div className={styles.chartBody}>
						<div className={styles.yAxis} aria-hidden="true">
							<span>{compactVnd(max)}</span>
							<span>{compactVnd((max * 2) / 3)}</span>
							<span>{compactVnd(max / 3)}</span>
							<span>0</span>
						</div>

						<div className={styles.plot}>
							<span className={styles.gridLine} aria-hidden="true" />
							<span className={styles.gridLine} aria-hidden="true" />
							<span className={styles.gridLine} aria-hidden="true" />
							<span className={styles.gridLine} aria-hidden="true" />

							<svg
								className={styles.chartSvg}
								viewBox="0 0 1000 100"
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								<path className={styles.forecastBand} d={bandPath} />
								<path
									className={styles.forecastLine}
									d={linePath}
									vectorEffect="non-scaling-stroke"
								/>
							</svg>
						</div>
					</div>

					<div className={styles.xAxis} aria-hidden="true">
						{ticks.map((index) => (
							<span key={forecast.months[index]?.date ?? index}>
								{monthLabel(forecast.months[index]?.date ?? "")}
							</span>
						))}
					</div>
				</div>
			) : (
				<p className={styles.forecastEmpty}>No forecast data available</p>
			)}

			{forecast.annual.length > 0 && (
				<p className={styles.forecastCaption}>
					Annual:{" "}
					{forecast.annual
						.map(
							(total) =>
								`${total.year} (${total.months}m) ${compactVnd(total.predicted)}`,
						)
						.join(" · ")}
				</p>
			)}
		</section>
	);
}

