import { describe, expect, it } from "vitest";

import { safeReturnPath, withReturnTo } from "./redirect";

describe("safeReturnPath", () => {
	it("keeps a same-origin path with query and hash", () => {
		expect(safeReturnPath("/products/8d-filter-mat?tab=care#reviews")).toBe(
			"/products/8d-filter-mat?tab=care#reviews",
		);
	});

	it("falls back for absolute, protocol-relative, and backslash URLs", () => {
		expect(safeReturnPath("https://evil.example/checkout")).toBe("/");
		expect(safeReturnPath("//evil.example/checkout")).toBe("/");
		expect(safeReturnPath("/\\evil.example")).toBe("/");
	});

	it("falls back for empty values", () => {
		expect(safeReturnPath(null)).toBe("/");
		expect(safeReturnPath("")).toBe("/");
	});

	it("does not return to an auth screen", () => {
		expect(safeReturnPath("/login?next=/cart")).toBe("/");
		expect(safeReturnPath("/register")).toBe("/");
		expect(safeReturnPath("/admin/login")).toBe("/");
	});
});

describe("withReturnTo", () => {
	it("encodes the destination", () => {
		expect(withReturnTo("/login", "/checkout")).toBe("/login?next=%2Fcheckout");
	});

	it("leaves the path alone without a destination", () => {
		expect(withReturnTo("/login", undefined)).toBe("/login");
	});

	it("never forwards an unsafe destination", () => {
		expect(withReturnTo("/login", "https://evil.example")).toBe("/login");
	});

	it("does not add a parameter for the home page", () => {
		expect(withReturnTo("/login", "/")).toBe("/login");
	});
});
