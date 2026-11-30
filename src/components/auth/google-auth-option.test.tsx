import { useEffect } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

vi.mock("next/script", () => ({
	default: function MockScript({ onReady }: { onReady?: () => void }) {
		useEffect(() => {
			onReady?.();
		}, [onReady]);
		return null;
	},
}));

import { GoogleAuthOption } from "./google-auth-option";

const initialize = vi.fn();
const renderButton = vi.fn();
const prompt = vi.fn();

beforeEach(() => {
	vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8080/api/v1");
	vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "test-client-id");
	vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);
	vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", undefined);
	initialize.mockReset();
	renderButton.mockReset();
	prompt.mockReset();
	window.google = {
		accounts: {
			id: {
				initialize,
				renderButton,
				prompt,
			},
		},
	} as unknown as Window["google"];
});

afterEach(() => {
	cleanup();
	vi.unstubAllEnvs();
	delete (window as { google?: unknown }).google;
});

it("initializes Google Identity Services with the popup UX mode", () => {
	render(<GoogleAuthOption text="signin_with" onError={vi.fn()} />);

	expect(initialize).toHaveBeenCalledTimes(1);
	expect(initialize.mock.calls[0][0]).toMatchObject({
		client_id: "test-client-id",
		ux_mode: "popup",
	});
	expect(renderButton).toHaveBeenCalledTimes(1);
});

it("renders the official Google button without a One Tap fallback", () => {
	render(<GoogleAuthOption text="signin_with" onError={vi.fn()} />);

	expect(renderButton).toHaveBeenCalledTimes(1);
	expect(prompt).not.toHaveBeenCalled();
	expect(
		screen.queryByRole("button", { name: /continue with google/i }),
	).toBeNull();
});
