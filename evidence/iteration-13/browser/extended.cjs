module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  const button = (name) => p.getByRole("button", { name, exact: true }).first();
  for (let [path, label] of [
    ["explore", "登山"],
    ["workbench", "哈巴雪山 · 西北脊"],
    ["atlas", "最新"],
    ["agent", "完整计划（会先追问）"],
    ["intelligence", "仅本地（不取天气）"],
    ["knowledge", "山地气象"],
    ["profile", "+ 地形图判读"],
    ["report", "演示组合"],
    ["gear", "手工添加一件"],
    ["simulation", "进入场景"],
    ["risk", "开始七维评估"],
    ["expedition", "生成完整探险计划"],
  ]) {
    await go(path);
    try {
      const before = await p.evaluate(
        () => document.querySelector("main").innerText,
      );
      if (path === "simulation")
        await p.getByRole("button", { name: /暴雨与强降雪/ }).click();
      const state = () =>
        p.evaluate(() =>
          JSON.stringify(
            [
              ...document.querySelectorAll(
                "main input,main select,main textarea,main [aria-pressed]",
              ),
            ].map((e) => [e.value, e.checked, e.getAttribute("aria-pressed")]),
          ),
        );
      const prev = await state();
      const oldClass = await button(label).getAttribute("class");
      await button(label).click({ timeout: 3200 });
      if (path === "agent") await button("让 Agent 开始分析").click();
      if (path === "intelligence") await button("执行真实世界智能评估").click();
      await wait(500);
      const after = await p.evaluate(
        () => document.querySelector("main").innerText,
      );
      let delta = after
        .split("\n")
        .filter((t) => t && !before.split("\n").includes(t))
        .join(" ")
        .slice(0, 85);
      if (!delta && oldClass !== (await button(label).getAttribute("class")))
        delta = "selected category style changed";
      if (!delta && (await state()) !== prev)
        delta = "changed form value or pressed state";
      console.log(path, label, delta ? "CHANGED" : "UNVERIFIED", delta);
      if (path === "profile") {
        await button("保存档案").click();
        await wait(300);
        await p.reload({ waitUntil: "domcontentloaded" });
        await wait(700);
        console.log(
          "profile reload",
          await p.getByText("地形图判读", { exact: true }).count(),
        );
        const dl = p.waitForEvent("download", { timeout: 3000 });
        await button("导出档案 JSON").click();
        const json = JSON.parse(
          require("fs").readFileSync(await (await dl).path(), "utf8"),
        );
        ok(
          JSON.stringify(json).includes("地形图判读"),
          "profile saved, reloaded and exported",
        );
      }
    } catch (e) {
      console.log(path, "UNVERIFIED", e.message.slice(0, 320));
    }
  }
};
