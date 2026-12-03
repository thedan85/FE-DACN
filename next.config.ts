import type { NextConfig } from "next";

/**
 * Browser-visible origins the app is allowed to contact. Derived from the same
 * public env values the app uses, so the CSP follows each deployment instead of
 * hard-coding one environment's URLs.
 */
function connectOrigins(): string[] {
	const origins = new Set<string>(["'self'"]);
	for (const value of [
		process.env.NEXT_PUBLIC_API_BASE_URL,
		process.env.NEXT_PUBLIC_SUPABASE_URL,
	]) {
		if (!value) continue;
		try {
			const url = new URL(value);
			origins.add(url.origin);
			if (url.protocol === "https:") origins.add(`wss://${url.host}`);
		} catch {
			// Invalid values fail fast in lib/env; never widen the CSP for them.
		}
	}
	// Google Identity Services is loaded on the sign-in screens.
	origins.add("https://accounts.google.com");
	return [...origins];
}

const scriptSources = [
	"'self'",
	// Next.js emits framework bootstrap scripts inline; without a nonce these
	// are required, and a nonce would break the statically rendered pages.
	"'unsafe-inline'",
	// React's development build uses eval() to reconstruct call stacks.
	// Production never does, so the exemption stays out of production.
	...(process.env.NODE_ENV === "development" ? ["'unsafe-eval'"] : []),
	"https://accounts.google.com",
];

const contentSecurityPolicy = [
	"default-src 'self'",
	`script-src ${scriptSources.join(" ")}`,
	// Google Identity Services injects its button stylesheet from its own origin.
	"style-src 'self' 'unsafe-inline' https://accounts.google.com",
	"img-src 'self' data: blob: https://res.cloudinary.com https://img.vietqr.io",
	"font-src 'self' data:",
	`connect-src ${connectOrigins().join(" ")}`,
	"frame-src https://accounts.google.com",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
	// Emit a self-contained Node server (.next/standalone) so the runtime image
	// does not need the full node_modules tree.
	output: "standalone",
	poweredByHeader: false,
	experimental: {
		agentUpgrade: "security",
	},
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "res.cloudinary.com",
				pathname: "/ibk3z2nt/**",
			},
		],
	},
	// HSTS is provided by the Vercel edge (and should be by any self-hosted
	// reverse proxy); sending a second one here would duplicate the header.
	logging: {
		fetches: {
			// Query strings can carry filters and identifiers; don't log them.
			fullUrl: false,
			hmrRefreshes: true,
		},
	},
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "Content-Security-Policy", value: contentSecurityPolicy },
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					{
						key: "Permissions-Policy",
						value: "camera=(), microphone=(), geolocation=()",
					},
				],
			},
		];
	},
};

export default nextConfig;
