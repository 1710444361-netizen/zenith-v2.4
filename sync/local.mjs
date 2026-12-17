import { createServer, request } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import sirv from "sirv";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
process.env.NEXT_TELEMETRY_DISABLED = "1";
process.env.ZENITH_LOCAL_DIR =
  process.env.ZENITH_LOCAL_DIR ||
  resolve(homedir(), "Documents/Codex/zenith-sync-data");
const { default: next } = await import("next");
const backend = next({ dev: false, hostname: "127.0.0.1", port: 3905 });
await backend.prepare();
const api = backend.getRequestHandler();
createServer((req, res) => api(req, res)).listen(3905, "127.0.0.1");
// 静态资源安全头（与 live/public/_headers 保持一致，使本地与生产行为一致）
const STATIC_SECURITY_HEADERS = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data: https://cdn.shopify.com https://cdn.recreation.gov https://www.travelyosemite.com; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://api.open-meteo.com https://api.weather.gov; font-src 'self' data:; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
};

for (const [port, dir] of [
  [3906, "web"],
  [3907, "mobile"],
]) {
  const assets = sirv(dir, { dev: true, etag: true });
  createServer((req, res) => {
    if (
      req.headers.host !== "127.0.0.1:" + port &&
      req.headers.host !== "localhost:" + port
    ) {
      res.writeHead(403).end();
      return;
    }
    if (!req.url.startsWith("/api/")) {
      for (const [k, v] of Object.entries(STATIC_SECURITY_HEADERS))
        res.setHeader(k, v);
      return assets(req, res);
    }
    const proxy = request(
      {
        host: "127.0.0.1",
        port: 3905,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: "127.0.0.1:3905" },
      },
      (response) => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      },
    );
    proxy.on("error", () => res.writeHead(503).end());
    req.pipe(proxy);
  }).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
}
