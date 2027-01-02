const storage = "https://nrxysqtqnvufgrjrxyer.supabase.co";
const apiPort = Number(process.env.API_PORT || 5000);
if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535)
  throw Error("Invalid API_PORT");
export default {
  devIndicators: false,
  poweredByHeader: false,
  images: {
    remotePatterns: [
      new URL(storage + "/storage/v1/object/public/images/products/**"),
    ],
    maximumRedirects: 0,
    minimumCacheTTL: 86400,
    deviceSizes: [384, 480, 640, 768, 960, 1280, 1536, 1920],
  },
  async headers() {
    const headers = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=()",
      },
      {
        key: "Content-Security-Policy",
        value:
          "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; img-src 'self' data: blob: " +
          storage,
      },
    ];
    if (process.env.NODE_ENV === "production")
      headers.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000",
      });
    return [
      { source: "/:path*", headers },
      {
        source: "/brand.webp",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://127.0.0.1:" + apiPort + "/api/:path*",
      },
    ];
  },
};
