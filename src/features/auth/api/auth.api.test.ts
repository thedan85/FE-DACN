import { afterEach, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { getAuthErrorMessage, register } from "./auth.api";

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
	vi.clearAllMocks();
});

function stubFetch(response: unknown) {
	const fetch = vi.fn().mockResolvedValue(
		new Response(JSON.stringify(response), {
			headers: { "Content-Type": "application/json" },
		}),
	);
	vi.stubGlobal("fetch", fetch);
	return fetch;
}

const user = {
	userId: "USR_new",
	email: "new@test.com",
	name: "New Customer",
	phone: "0900000000",
	address: null,
	roleCode: "CUSTOMER",
	roleName: "Customer",
	permissions: [],
	hasPassword: true,
};

it("uses the session returned by register instead of expecting a userId-only body", async () => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	const fetch = stubFetch({
		code: 201,
		message: "registered successfully",
		data: {
			accessToken: "access-token",
			expiresIn: 3600,
			tokenType: "Bearer",
			user,
		},
	});

	const session = await register({
		name: "New Customer",
		email: "new@test.com",
		phone: "0900000000",
		password: "password123",
	});

	const [input, init] = fetch.mock.calls[0] as [string, RequestInit];
	expect(new URL(String(input)).pathname).toBe("/api/v1/auth/register");
	expect(init.method).toBe("POST");
	expect(init.credentials).toBe("include");
	expect(session.accessToken).toBe("access-token");
	expect(session.user).toEqual(user);
});

it("does not report an unexpected client-side failure as a connection problem", () => {
	expect(getAuthErrorMessage(new Error("Unexpected token"))).toBe(
		"Something went wrong. Please try again.",
	);
	expect(getAuthErrorMessage(new ApiError("Email already exists", 409))).toBe(
		"Email already exists",
	);
	expect(getAuthErrorMessage(new ApiError("Network down", 0))).toBe(
		"Unable to reach the server. Please check your connection and try again.",
	);
});
