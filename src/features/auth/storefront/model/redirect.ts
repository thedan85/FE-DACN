/**
 * Only same-origin paths are valid post-login destinations. Reject absolute
 * URLs, protocol-relative URLs, and backslashes that browsers may normalize
 * into an authority.
 */
export function safeReturnPath(
	value: string | null | undefined,
	fallback = "/",
): string {
	if (!value || !value.startsWith("/") || value.startsWith("//")) {
		return fallback;
	}

	if (value.includes("\\")) {
		return fallback;
	}

	const pathname = value.split(/[?#]/)[0];
	if (
		pathname === "/login" ||
		pathname === "/register" ||
		pathname === "/admin/login"
	) {
		return fallback;
	}

	return value;
}

/** Adds a sanitized `next` parameter to an auth route. */
export function withReturnTo(
	path: string,
	returnTo: string | null | undefined,
): string {
	const destination = safeReturnPath(returnTo, "");
	if (!destination || destination === "/") {
		return path;
	}

	return `${path}?next=${encodeURIComponent(destination)}`;
}