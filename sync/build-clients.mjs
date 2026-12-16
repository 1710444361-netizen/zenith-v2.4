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
await cp(live, "web", { recursive: true });
await cp("sync.html", "web/sync.html");
for (const page of ["index", "routes", "plan", "ask"]) {
  const file = "web/" + page + ".html";
  let html = await readFile(file, "utf8");
  html =
    page === "index"
      ? html
          .replace("<nav>", '<nav><a href="sync.html">同步行程</a>')
          .replace(
            '<a href="plan.html">行程规划</a><details>',
            '<a href="sync.html">同步行程</a><details>',
          )
      : html.replace(
          '<a href="ask.html">查知识</a>',
          '<a href="ask.html">查知识</a><a href="sync.html">同步行程</a>',
        );
  if (page === "plan")
    html = html.replace(
      "</html>",
      '<script src="import-draft.js"></script></html>',
    );
  await writeFile(file, html);
}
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
