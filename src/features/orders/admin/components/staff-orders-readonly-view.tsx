"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Drawer, Input, Select, Table, Typography } from "antd";
import type { TableColumnsType } from "antd";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { getAuthErrorMessage } from "@/features/auth/api/auth.api";
import { useNotificationStore } from "@/features/notifications/store";
import { paymentMethodLabel } from "@/features/orders/storefront/model/order-display";
import { formatDate, formatVndPrice, STORE_TIME_ZONE } from "@/features/products/storefront/model/product-format";
import { ApiError } from "@/lib/api/client";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/constants/labels";
import type { OrderStatus } from "@/types";
import type { Order, OrderPage } from "../../types";
import { listStaffOrders } from "../api/staff-orders.api";
import { OrderDetails } from "./staff-orders-view";
import styles from "./staff-orders-view.module.css";

type StatusFilter = "ALL" | OrderStatus;
type ListState =
	| { status: "loading" }
	| { status: "forbidden" }
	| { status: "error"; message: string; retryable: boolean }
	| { status: "ready"; page: OrderPage };

const statusOptions = [
	{ value: "ALL", label: "All statuses" },
	...Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

/** Read-only order list: state transitions are handled outside this page. */
export function StaffOrdersReadonlyView() {
	const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
	const [query, setQuery] = useState("");
	const [page, setPage] = useState(0);
	const [reloadKey, setReloadKey] = useState(0);
	const [detailOrder, setDetailOrder] = useState<Order | null>(null);
	const [state, setState] = useState<ListState>({ status: "loading" });
	const inboxRevision = useNotificationStore((value) => value.revision);
	const listKey = JSON.stringify([statusFilter, query, page]);
	const lastListKey = useRef<string | null>(null);

	useEffect(() => {
		let active = true;
		const showLoading = lastListKey.current !== listKey;
		lastListKey.current = listKey;
		queueMicrotask(() => { if (active && showLoading) setState({ status: "loading" }); });
		listStaffOrders({
			page, size: 20,
			status: statusFilter === "ALL" ? undefined : statusFilter,
			q: query || undefined,
		}).then((data) => {
			if (!active) return;
			const lastPage = Math.max(0, data.totalPages - 1);
			if (page > lastPage) { setPage(lastPage); return; }
			setState({ status: "ready", page: data });
			setDetailOrder((current) => current
				? data.content.find((order) => order.orderId === current.orderId) ?? null : null);
		}).catch((error: unknown) => {
			if (!active) return;
			if (error instanceof ApiError && error.status === 403) {
				setState({ status: "forbidden" });
			} else {
				setState({
					status: "error",
					message: getAuthErrorMessage(error),
					retryable: !(error instanceof ApiError) || error.status === 0 || error.status >= 500,
				});
			}
		});
		return () => { active = false; };
	}, [statusFilter, query, page, reloadKey, inboxRevision, listKey]);

	const columns: TableColumnsType<Order> = [
		{ title: "Order ID", key: "orderId", minWidth: 136,
			render: (_, order) => <span className={styles.orderId}>#{order.orderId}</span> },
		{ title: "Customer", dataIndex: "customerName", key: "customer", minWidth: 168, className: styles.customer },
		{ title: "Status", key: "status", render: (_, order) => ORDER_STATUS_LABELS[order.status] },
		{ title: "Total", key: "total", align: "right", className: styles.total,
			render: (_, order) => formatVndPrice(order.total) },
		{ title: "Payment method", key: "method",
			render: (_, order) => order.payment ? paymentMethodLabel(order.payment.method) : "—" },
		{ title: "Payment status", key: "payment",
			render: (_, order) => order.payment ? PAYMENT_STATUS_LABELS[order.payment.status] : "—" },
		{ title: "GHN code", key: "ghn",
			render: (_, order) => order.ghnOrderCode ? <Typography.Text code>{order.ghnOrderCode}</Typography.Text> : "—" },
		{ title: "Created at", key: "created",
			render: (_, order) => formatDate(order.createdAt, STORE_TIME_ZONE) ?? "—" },
		{ title: "Actions", key: "actions",
			render: (_, order) => <Button size="small" onClick={() => setDetailOrder(order)}>View</Button> },
	];

	return (
		<section className={styles.page}>
			<header className={styles.header}>
				<div>
					<Typography.Title level={1} className={styles.title}>Orders</Typography.Title>
					<Typography.Text type="secondary" className={styles.subtitle}>
						View customer orders and their payment and shipping status.
					</Typography.Text>
				</div>
			</header>
			<div className={styles.filters}>
				<Select<StatusFilter> aria-label="Filter by status" value={statusFilter}
					onChange={(value) => { setStatusFilter(value); setPage(0); }}
					options={statusOptions} style={{ minWidth: 180 }} />
				<Input.Search className={styles.search} placeholder="Search by order ID" maxLength={100}
					allowClear onSearch={(value) => { setQuery(value.trim()); setPage(0); }}
					onChange={(event) => { if (event.target.value === "") { setQuery(""); setPage(0); } }} />
			</div>
			{state.status === "forbidden" ? (
				<ErrorState title="You do not have access to orders."
					description="Ask an administrator for the order:read permission." />
			) : state.status === "error" ? (
				<ErrorState title="Could not load orders" description={state.message}
					onRetry={state.retryable ? () => setReloadKey((key) => key + 1) : undefined} />
			) : state.status === "loading" ? (
				<LoadingState rows={6} label="Loading orders" />
			) : state.page.content.length === 0 ? (
				<EmptyState title="No orders match these filters." />
			) : (
				<Table<Order> className={styles.table} classNames={{ header: { cell: styles.columnHeading } }}
					rowKey="orderId" columns={columns} dataSource={state.page.content} scroll={{ x: 1360 }}
					pagination={{ current: page + 1, total: state.page.totalElements, pageSize: 20,
						showSizeChanger: false, onChange: (next) => setPage(next - 1) }} />
			)}
			<Drawer title={detailOrder ? `Order #${detailOrder.orderId}` : "Order details"}
				open={detailOrder !== null} size={560} onClose={() => setDetailOrder(null)}>
				{detailOrder && <OrderDetails order={detailOrder} />}
			</Drawer>
		</section>
	);
}
