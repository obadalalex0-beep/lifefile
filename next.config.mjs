const SUPABASE = "https://wlrkmttyyakajravvotw.supabase.co";
const isProd = process.env.NODE_ENV === "production";

// Prehliadač smie načítať skripty a údaje iba z našej stránky a z našej databázy.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${SUPABASE}`,
  "font-src 'self' data:",
  `connect-src 'self' ${SUPABASE} wss://wlrkmttyyakajravvotw.supabase.co`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  `form-action 'self' ${SUPABASE}`,
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Navštívené stránky sa pri návrate ukážu hneď (30 s), prednačítané stránky 3 min
  experimental: { staleTimes: { dynamic: 30, static: 180 } },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Stránky s osobnými údajmi sa neukladajú do vyrovnávacej pamäte
      { source: "/((?!_next/static|_next/image|icon|apple-icon|sw.js|manifest).*)", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
};
export default nextConfig;
