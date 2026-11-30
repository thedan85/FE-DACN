import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    // Emit a self-contained Node server (.next/standalone) so the runtime image
    // does not need the full node_modules tree.
    output: "standalone",
    images: {
        remotePatterns: [
            {
                protocol: "https",
                hostname: "res.cloudinary.com",
                pathname: "/ibk3z2nt/**",
            },
        ],
    },
    logging: {
        fetches: {
            fullUrl: true,
            hmrRefreshes: true,
        }
    }
};

export default nextConfig;
