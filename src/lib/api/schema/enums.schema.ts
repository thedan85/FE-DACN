
import { z } from "zod";

// Admin
export const AdminStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);

// Employee
export const EmployeeStatusSchema = z.enum(["ACTIVE", "INACTIVE"]);

// Notification
export const NotificationStatusSchema = z.enum(["UNREAD", "READ"]);

export const NotificationTypeSchema = z.enum([
	"ORDER",
	"PROMOTION",
	"SYSTEM",
]);

// Order
export const OrderStatusSchema = z.enum([
	"PENDING",
	"CONFIRMED",
	"SHIPPING",
	"COMPLETED",
	"CANCELLED",
	"REFUND_REQUESTED",
	"REFUNDED",
]);

export const RefundStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);

// Payment
export const PaymentMethodSchema = z.enum([
	"CREDIT_CARD",
	"DEBIT_CARD",
	"BANK_TRANSFER",
	"E_WALLET",
	"COD",
	"VIETQR",
]);

export const PaymentStatusSchema = z.enum([
	"PENDING",
	"CONFIRMED",
	"FAILED",
	"REFUNDED",
	"REFUND_REQUIRED",
]);

// Product
export const ProductStatusSchema = z.enum([
	"DRAFT",
	"ACTIVE",
	"INACTIVE",
	"DELETED",
]);

// User
export const UserStatusSchema = z.enum([
	"ACTIVE",
	"LOCKED",
	"DELETED",
]);