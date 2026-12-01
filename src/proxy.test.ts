// @vitest-environment node
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

describe("admin proxy", () => {
	it("redirects a visitor with no refresh cookie away from the admin shell", () => {
		const response = proxy(new NextRequest("https://example.com/admin/orders"));
		expect(response.status).toBe(307);
		expect(response.headers.get("location")).toBe("https://example.com/admin/login");
	});

	it("lets a request with a refresh cookie continue to the admin shell", () => {
		const request = new NextRequest("https://example.com/admin/orders");
		request.cookies.set("refresh_token", "a-refresh-token");
		const response = proxy(request);
		expect(response.status).toBe(200);
		expect(response.headers.get("x-middleware-next")).toBe("1");
	});

	it("does not redirect the sign-in page itself", () => {
		const response = proxy(new NextRequest("https://example.com/admin/login"));
		expect(response.status).toBe(200);
		expect(response.headers.get("location")).toBeNull();
	});
});
