module.exports = async ({ go, p, wait, ok }) => {
  await go("profile");
  const btn = (name) => p.getByRole("button", { name, exact: true }).first();
  await btn("+ 地形图判读").click();
  await btn("保存档案").click();
  await wait(700);
  await p.reload({ waitUntil: "domcontentloaded" });
  await wait(900);
  const [download] = await Promise.all([
    p.waitForEvent("download", { timeout: 9000 }),
    btn("导出档案 JSON").click(),
  ]);
  const data = JSON.parse(
    require("fs").readFileSync(await download.path(), "utf8"),
  );
  ok(JSON.stringify(data).includes("地形图判读"), "saved JSON export");
  await btn("清空本机档案").click();
  await wait(500);
  ok(
    (await p.innerText("main")).includes("已清空"),
    "clear isolated test profile",
  );
};
