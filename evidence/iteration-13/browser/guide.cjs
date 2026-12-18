module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await go("ask.html");
  await $("#q").fill("雨天徒步需要哪些装备");
  await click("#search button");
  await p.waitForFunction(
    () => !document.querySelector("#search button").disabled,
  );
  console.log((await $("#answer").innerText()).slice(0, 80));
  ok(await $("#answer section").count(), "knowledge evidence");
  await click(".zn-guide-launch");
  const ask = async (text) => {
    await $(".zn-guide-input").fill(text);
    await click(".zn-guide-send");
    await p.waitForFunction(() => !document.querySelector(".zn-guide-busy"));
  };
  await ask("雨天徒步装备");
  ok(await $(".zn-guide-meta").count(), "answer labels");
  await ask("登山杖怎么用");
  await click(".zn-guide-close");
  await click(".zn-guide-launch");
  ok(
    (await p.locator(".zn-guide-row.is-user").count()) === 2,
    "follow up history",
  );
  await p.route("**/api/knowledge/ask", (r) =>
    r.fulfill({ status: 503, json: {} }),
  );
  await ask("高原徒步");
  ok(await p.getByText("重试", { exact: true }).count(), "failure");
  await p.unroute("**/api/knowledge/ask");
  await p.getByText("重试", { exact: true }).click();
  await p.waitForFunction(() => !document.querySelector(".zn-guide-busy"));
  ok(!(await p.getByText("重试", { exact: true }).count()), "retry");
  await snap("knowledge-guide");
  await p.getByText("清空对话", { exact: true }).click();
  ok(!(await $(".zn-guide-row.is-user").count()), "clear");
};
