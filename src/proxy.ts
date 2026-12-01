import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optimistic server-side gate for the admin shell. The access token lives only
 * in browser memory, so this checks the HttpOnly refresh cookie the backend
 * sets. It stops guests from ever receiving the admin shell; role enforcement
 * remains with the client guard and the backend's RBAC rules.
 */
const REFRESH_COOKIE = "refresh_token";
const ADMIN_LOGIN_PATH = "/admin/login";

export function proxy(request: NextRequest) {
	if (request.nextUrl.pathname === ADMIN_LOGIN_PATH) {
		return NextResponse.next();
	}

	if (!request.cookies.get(REFRESH_COOKIE)?.value) {
		const loginUrl = request.nextUrl.clone();
		loginUrl.pathname = ADMIN_LOGIN_PATH;
		loginUrl.search = "";
		return NextResponse.redirect(loginUrl);
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/admin/:path*"],
};
