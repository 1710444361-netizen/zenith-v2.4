const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const root = "http://127.0.0.1:3906/";
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  console.log("Chrome", b.version());
  try {
    for (let part of process.argv.slice(2)) {
      console.log("MODULE", part);
      const c = await b.newContext({ viewport: { width: 1280, height: 850 } }),
        p = await c.newPage();
      p.setDefaultTimeout(4500);
      p.on("pageerror", (e) => console.log("error", e.message.slice(0, 110)));
      const go = async (path) => {
          await p.goto(root + path, { waitUntil: "domcontentloaded" });
          await p.waitForTimeout(600);
        },
        $ = (s) => p.locator(s).first(),
        click = (s) => $(s).click(),
        wait = (ms) => p.waitForTimeout(ms),
        snap = (name) =>
          p.screenshot({
            path: "evidence/final-handoff/screenshots/" + name + ".png",
            timeout: 6000,
          }),
        ok = (x, m) => {
          assert.ok(x, m);
          console.log("PASS", m);
        };
      await require("./" + part + ".cjs")({
        b,
        c,
        p,
        root,
        go,
        $,
        click,
        wait,
        snap,
        ok,
      });
      await c.close();
    }
  } finally {
    await b.close();
  }
})();
