import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    devIndicators: false,
    async redirects() {
        return [
            {
                source: "/",
                destination: "/login",
                permanent: false,
            },
        ];
    },
    async rewrites() {
        return [
            {
                source: "/api/:path*",
                destination: "http://localhost:8082/api/:path*",
            },
        ];
    },
};

export default nextConfig;
