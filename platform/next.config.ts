import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Where scripts may come from. Only our own origin and the third parties the site really loads:
 * Yandex Metrika (consent-gated) and Telegram's Mini App script. 'unsafe-inline' stays because Next.js
 * and the two bootstrap scripts in the layout are inline and nonces would make every page dynamic;
 * eval is refused in production. Images, fonts and fetches are deliberately left open so maps, OAuth
 * and Google Fonts keep working.
 */
const baseScripts = ["'self'", "'unsafe-inline'", "blob:", "https://mc.yandex.ru", "https://mc.yandex.com", "https://yastatic.net", "https://telegram.org", ...(isDev ? ["'unsafe-eval'"] : [])];
/** Yandex Maps 2.1 (only its own frame page, see lib/map-frame) loads further scripts from its own hosts and needs eval for its templates. */
const mapScripts = [...baseScripts, "https://api-maps.yandex.ru", "https://yandex.ru", "https://*.yandex.ru", "https://*.yandex.net", ...(isDev ? [] : ["'unsafe-eval'"])];

/** Telegram Web (web.telegram.org) shows Mini Apps in a frame; the phone apps use their own view. */
const telegramFrames = ["'self'", "https://web.telegram.org", "https://*.telegram.org"];

const csp = (scripts: string[], frames: string[] = ["'self'"]) => [
  `script-src ${scripts.join(" ")}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  `frame-ancestors ${frames.join(" ")}`,
  ...(isDev ? [] : ["upgrade-insecure-requests"])
].join("; ");

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
    // The server has 1 GB of RAM; its deploy can lower the build workers with NEXT_BUILD_CPUS.
    cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
    // CSS ships as separate hashed files that the browser caches across pages; the server sends them over
    // HTTP/2 with long nginx caching. Inlining (inlineCss) copied ~450 KB of CSS into every HTML page three times
    // (one <style> plus two copies in the RSC payload), so it stays off.
    inlineCss: false,
    // The dev disk cache left pages reloading in an endless loop after a server restart.
    turbopackFileSystemCacheForDev: false
  },
  // tsc runs in CI and locally; the server build skips it (NEXT_SKIP_TYPECHECK=1) only to save memory.
  typescript: { ignoreBuildErrors: process.env.NEXT_SKIP_TYPECHECK === "1" },
  poweredByHeader: false,
  output: "standalone",
  // The server deploy builds into a side folder (NEXT_DIST_DIR) and swaps it in, so the live site keeps serving during a build.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // One address per page: www.tecsecure.uz served a full second copy of the site. The API is left alone so a webhook
  // or a payment callback registered on www keeps working. nginx caches the two hosts separately, so this cannot loop.
  async redirects() {
    return [
      { source: "/:path((?!api/).*)", has: [{ type: "host", value: "www.tecsecure.uz" }], destination: "https://tecsecure.uz/:path", permanent: true },
      { source: "/ru/uslugi", destination: "/ru", permanent: true },
      { source: "/xizmat", destination: "/services", permanent: true }
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
          { key: "Content-Security-Policy", value: csp(baseScripts) }
        ]
      },
      // Later rules win for the same header: the map's frame page gets the wider script list, no site page does.
      { source: "/api/public/map-frame", headers: [{ key: "Content-Security-Policy", value: csp(mapScripts) }] },
      // The Mini Apps may be framed by Telegram Web. frame-ancestors overrides X-Frame-Options in browsers that know it.
      { source: "/tg/:path*", headers: [{ key: "Content-Security-Policy", value: csp(baseScripts, telegramFrames) }] },
    ];
  }
};

export default nextConfig;
