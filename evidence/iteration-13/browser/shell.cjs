module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  for (let path of ["", "atlas", "explore", "routes.html", "intelligence"]) {
    await go(path);
    console.log(
      path,
      (await p.innerText("body")).slice(0, 115),
      await p.locator("main").count(),
    );
    if (!path) {
      ok((await p.locator("main a").count()) > 1, "home links");
      await snap("home-before-nav");
    }
    if (path === "routes.html")
      ok(
        (await p.innerText("footer")).includes("不可用于导航"),
        "warning retained",
      );
  }
};
