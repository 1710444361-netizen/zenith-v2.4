const { chromium } = require("playwright"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" }),
    base = "http://127.0.0.1:3906/",
    out = [];
  try {
    let paths = [
      "",
      "routes.html",
      "routes.html?route=hk617",
      "plan.html?route=hk617",
      "shop.html",
      "ask.html",
      "sync.html",
      "agent",
      "admin/clicks.html",
      "explore",
      "atlas",
      "routes",
      "expedition",
      "plan",
      "simulation",
      "risk",
      "shop",
      "gear",
      "knowledge",
      "intelligence",
      "ask",
      "profile",
      "report",
      "workbench",
      "settings.html",
      "shop/",
      "atlas.html",
      "agent.html",
      "_not-found.html",
    ];
    const files = fs
      .readdirSync("live/public", { recursive: true })
      .filter((f) => f.endsWith(".html"));
    paths = [
      ...new Set([
        ...paths,
        ...files,
        "routes.html?track=app-jiyuan",
        "routes.html?track=app-wutaishan",
        "routes.html?info=1",
      ]),
    ];
    for (let width of process.env.ALL
      ? [1440, 1280, 1024, 768, 390, 844]
      : [1280, 390]) {
      let ctx = await b.newContext({
        viewport: { width, height: width === 844 ? 390 : 850 },
      });
      await ctx.route("**/*", (r) =>
        r.request().url().startsWith("http://127.0.0.1:")
          ? r.continue()
          : r.abort(),
      );
      let queue = [...paths];
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          while (queue.length) {
            let path = queue.shift(),
              p = await ctx.newPage(),
              errors = [];
            p.on("pageerror", (e) => errors.push(e.message.slice(0, 130)));
            p.on("response", (r) => {
              if (r.status() >= 400)
                errors.push(r.status() + r.url().slice(21, 100));
            });
            p.on("console", (m) => {
              if (/security policy/i.test(m.text()))
                errors.push(m.text().slice(0, 90));
            });
            let res = await p.goto(base + path, {
              waitUntil: "domcontentloaded",
            });
            await p.waitForTimeout(950);
            let data = await p.evaluate(() => {
              let all = (s) => [...document.querySelectorAll(s)],
                vis = (e) => e.getClientRects().length > 0;
              return {
                title: document.title,
                rail: all("#zn-rail a").length,
                active: all("#zn-rail [aria-current]").length,
                head: all("header").map((e) => e.innerText.slice(0, 100)),
                controls: all(
                  "button,a,input,select,textarea,summary,[role=button]",
                )
                  .filter(vis)
                  .map((e) => [
                    e.tagName,
                    e.id,
                    e.innerText?.trim().slice(0, 25) ||
                      e.ariaLabel ||
                      e.placeholder,
                    e.getAttribute("href"),
                  ]),
                overflow: document.documentElement.scrollWidth - innerWidth,
                body: document.body.innerText.slice(0, 200),
                canvas: all("canvas").length,
                ms: Math.round(
                  performance.getEntriesByType("navigation")[0]
                    .domContentLoadedEventEnd,
                ),
              };
            });
            out.push({
              path,
              width,
              status: res.status(),
              ...data,
              errors: [...new Set(errors)].slice(0, 6),
            });
            await p.close();
          }
        }),
      );
      await ctx.close();
      fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
    }
  } finally {
    await b.close();
  }
})();
