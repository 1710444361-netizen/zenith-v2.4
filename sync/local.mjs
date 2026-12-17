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
    if (!req.url.startsWith("/api/")) return assets(req, res);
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
