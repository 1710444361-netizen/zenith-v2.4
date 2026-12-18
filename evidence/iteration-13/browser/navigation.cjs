module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await go("");
  const links = await p
    .locator("#zn-rail a")
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")));
  ok(new Set(links).size === 17, "17 destinations");
  for (const href of links) {
    await click('#zn-rail a[href="' + href + '"]');
    await p.waitForURL((u) => u.pathname === href);
    await p.waitForSelector("#zn-rail");
    await wait(320);
    ok((await p.locator("#zn-rail a[aria-current=page]").count()) === 1, href);
  }
};
