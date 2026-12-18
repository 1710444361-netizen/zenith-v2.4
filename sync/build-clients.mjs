import { cp, readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
const app = resolve("../app/taozhiyaoyao-app");
const live = resolve("../live/public");
const routes = JSON.parse(
  await readFile(live + "/routes-v3.json", "utf8"),
).rows;
const catalog = routes.map(
  ({ id, rev, title, area, blocked, conflict, km }) => ({
    id,
    rev,
    title,
    area,
    blocked,
    conflict,
    km,
  }),
);
await writeFile("catalog.json", JSON.stringify(catalog));
await mkdir("web", { recursive: true });
await import("./adapt-export.mjs");
await cp(live, "web", { recursive: true });
await cp("sync.html", "web/sync.html");
// Account actions live in sync-ui. Do not re-inject a second toolbar after </html>.
if (process.argv.includes("--web-only")) process.exit(0);
await cp("import-draft.js", "web/import-draft.js");
for (const args of [
  ["--config", "sync-web.config.js"],
  ["--outDir", "../../sync/mobile", "--emptyOutDir"],
]) {
  execFileSync(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "build", ...args],
    { cwd: app, stdio: "inherit" },
  );
}
