(() => {
  function H(t, n) {
    n.innerHTML =
      '<summary>\u5BF9\u7167\u6211\u81EA\u5DF1\u7684 GPX</summary><p>\u53EA\u5728\u672C\u673A\u89E3\u6790\uFF0C\u4E0D\u4E0A\u4F20\u3002\u9009\u62E9\u540C\u4E00\u6BB5\u8DEF\u7EBF\u7684\u8F68\u8FF9\uFF0C\u6BD4\u8F83\u957F\u5EA6\u548C\u8D77\u7EC8\u70B9\u3002</p><input type="file" accept=".gpx"><p role="status"></p>';
    let a = n.querySelector("p:last-child"),
      r = ([m, p], [d, e]) =>
        12742 *
        Math.asin(
          Math.min(
            1,
            Math.sqrt(
              Math.sin(((m - d) * Math.PI) / 360) ** 2 +
                Math.cos((m * Math.PI) / 180) *
                  Math.cos((d * Math.PI) / 180) *
                  Math.sin(((p - e) * Math.PI) / 360) ** 2,
            ),
          ),
        );
    n.querySelector("input").onchange = async (m) => {
      let p = m.target.files[0];
      if (((a.textContent = ""), !!p))
        try {
          if (p.size > 5e6) throw Error();
          let d = await p.text();
          if (/<!DOCTYPE|<!ENTITY/i.test(d)) throw Error();
          let e = new DOMParser().parseFromString(d, "application/xml");
          if (
            e.documentElement.localName !== "gpx" ||
            e.querySelector("parsererror")
          )
            throw Error();
          let c = 0,
            h = 0,
            $ = 0,
            u,
            b;
          for (let i of e.getElementsByTagNameNS("*", "trkseg")) {
            let l;
            for (let v of i.getElementsByTagNameNS("*", "trkpt")) {
              let f = ["lat", "lon"]
                .map((y) => {
                  var k;
                  return (
                    ((k = v.getAttribute(y)) == null ? void 0 : k.trim()) ||
                    "NaN"
                  );
                })
                .map(Number);
              if (
                !f.every(Number.isFinite) ||
                Math.abs(f[0]) > 90 ||
                Math.abs(f[1]) > 180 ||
                ++$ > 6e4
              )
                throw Error();
              if (l) {
                let y = r(l, f);
                ((c += y), (h = Math.max(y, h)));
              }
              (u || (u = f), (l = b = f));
            }
          }
          if (!c) throw Error();
          a.textContent =
            $ +
            " \u4E2A\u70B9\uFF0C\u5408\u8BA1 " +
            c.toFixed(2) +
            " km\u3002\u6700\u5927\u76F8\u90BB\u70B9\u8DDD " +
            h.toFixed(2) +
            " km\u3002" +
            (t.km
              ? "\u4E0E\u53D1\u5E03\u91CC\u7A0B\u76F8\u5DEE " +
                Math.abs(c - t.km).toFixed(2) +
                " km\u3002"
              : "") +
            (t.measured
              ? "\u8D77\u70B9\u3001\u7EC8\u70B9\u8DDD\u516C\u5F00\u7EBF\u5F62\u9996\u70B9\u5206\u522B\u4E3A " +
                r(u, t.point).toFixed(2) +
                "\u3001" +
                r(b, t.point).toFixed(2) +
                " km\u3002"
              : "") +
            "\u672A\u9A8C\u8BC1\u8F68\u8FF9\u6765\u6E90\u4E0E\u91CD\u5408\u5EA6\uFF0C\u4E0D\u6539\u53D8\u6863\u6848\u72B6\u6001\u3002";
        } catch {
          a.textContent =
            "\u8BF7\u9009\u62E9\u542B\u6709\u6548\u8F68\u8FF9\u6BB5\u7684 GPX\uFF0C\u6700\u591A 5 MB\u30016 \u4E07\u4E2A\u70B9\u3002";
        }
    };
  }
  var R = [
    {
      name: "\u5934\u706F",
      spec: "\u7167\u660E\u4E0E\u5907\u7528\u7535\u6E90",
      weight: 110,
      volume: 0.4,
      zone: "\u9876\u5305",
      cost: 160,
      rent: 12,
    },
    {
      name: "\u80CC\u5305",
      spec: "\u6309\u8D1F\u91CD\u4E0E\u80CC\u957F\u8BD5\u914D",
      weight: 1300,
      volume: 0,
      zone: "\u80CC\u8D1F",
      cost: 420,
      rent: 28,
    },
    {
      name: "\u9632\u96E8\u5C42",
      spec: "\u9632\u6C34\u3001\u53EF\u53E0\u7A7F",
      weight: 390,
      volume: 1.5,
      zone: "\u4E3B\u4ED3\u4E0A\u5C42",
      cost: 320,
      rent: 22,
    },
    {
      name: "\u4FDD\u6E29\u5C42",
      spec: "\u6309\u9884\u62A5\u4F4E\u6E29\u590D\u6838",
      weight: 520,
      volume: 3,
      zone: "\u4E3B\u4ED3\u4E0B\u5C42",
      cost: 460,
      rent: 32,
    },
    {
      name: "\u7761\u888B",
      spec: "\u6838\u5BF9\u8212\u9002\u6E29\u6807\u4E0E\u4F4F\u5BBF",
      weight: 1250,
      volume: 9,
      zone: "\u4E3B\u4ED3\u4E0B\u5C42",
      cost: 680,
      rent: 40,
    },
    {
      name: "\u5934\u76D4",
      spec: "\u6309\u8FD0\u52A8\u7C7B\u522B\u53CA\u5934\u56F4\u6838\u5BF9\u8BA4\u8BC1",
      weight: 290,
      volume: 5,
      zone: "\u5916\u6302",
      cost: 380,
      rent: 25,
    },
    {
      name: "\u50A8\u6C34\u5BB9\u5668",
      spec: "\u6309\u6C34\u6E90\u95F4\u8DDD\u590D\u6838\u5BB9\u91CF",
      weight: 180,
      volume: 2,
      zone: "\u4FA7\u888B",
      cost: 60,
      rent: 0,
    },
  ];
  function E(t) {
    return R.filter(
      (n) =>
        t.gear.includes(n.name) ||
        (n.name === "\u7761\u888B"
          ? t.days > 1
          : n.name === "\u5934\u76D4"
            ? t.sport !== "\u5F92\u6B65"
            : !0),
    );
  }
  var I = [
      "\u4EA4\u901A",
      "\u4F4F\u5BBF",
      "\u9910\u996E",
      "\u95E8\u7968\u548C\u8BB8\u53EF",
      "\u88C5\u5907\u8D2D\u4E70",
      "\u88C5\u5907\u79DF\u8D41",
      "\u8017\u6750",
      "\u5176\u4ED6",
      "\u9884\u5907\u91D1",
    ],
    D = ["\u7ECF\u6D4E\u578B", "\u5747\u8861\u578B", "\u4E13\u4E1A\u578B"];
  function O(t, n, a, r = {}, m = []) {
    return D.map((p, d) => {
      let e = E(t).map((u) => {
          var f;
          let b = Math.max(0, n - (a[u.name] || 0)),
            i = (f = r[u.name]) != null ? f : u.cost,
            l =
              !m.includes(u.name) &&
              u.rent > 0 &&
              d < 2 &&
              u.rent * t.days < i &&
              (d === 0 || i > 400),
            v = l ? u.rent * t.days : i;
          return { ...u, qty: b, unit: v, rent: l, amount: v * b };
        }),
        c = (u) => e.reduce((b, i) => b + (i.rent === u ? i.amount : 0), 0),
        h = [
          n * [120, 220, 360][d],
          n * (t.days - 1) * [80, 160, 280][d],
          n * t.days * [45, 75, 110][d],
          n * 80,
          c(!1),
          c(!0),
          n * t.days * 25,
          n * 30,
        ],
        $ = h.reduce((u, b) => u + b, 0);
      return (
        h.push(Math.ceil($ / 10)),
        { name: p, items: e, rows: h, total: $ + h[8] }
      );
    });
  }
  var o = (t) => document.getElementById(t),
    j = o("app"),
    x = new URLSearchParams(location.search),
    S = /^\/plan(?:\.html)?$/.test(location.pathname),
    s = (t) =>
      String(t != null ? t : "").replace(
        /[&<>"']/g,
        (n) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[n],
      ),
    w = (t, n) =>
      /^https:\/\//.test(t)
        ? '<a target="_blank" rel="noopener noreferrer" href="' +
          s(t) +
          '">' +
          s(n) +
          " \u2197</a>"
        : "",
    q = (t) => (t.km ? t.km + " km" : "\u91CC\u7A0B\u5F85\u6838"),
    z = (t) =>
      t.blocked
        ? "\u6682\u505C\u89C4\u5212 \xB7 " +
          (t.access || "\u72B6\u6001\u5F02\u5E38")
        : t.conflict
          ? "\u91CC\u7A0B\u6216\u8F68\u8FF9\u5F85\u6838"
          : t.note
            ? "\u9644\u5386\u53F2\u6E38\u8BB0"
            : t.match
              ? "\u4E24\u9875\u91CC\u7A0B\u76F8\u7B26"
              : t.gpx
                ? "\u6709\u5B98\u65B9 GPX"
                : "\u6765\u6E90\u53EF\u67E5",
    G = (t) =>
      '<span class="' +
      (t.blocked || t.conflict ? "warn" : "lime") +
      '">' +
      s(z(t)) +
      "</span>",
    B = (t) => {
      try {
        return localStorage.getItem(t);
      } catch {
        return null;
      }
    },
    M,
    C,
    U = (t) =>
      (S ? "plan" : "routes") + ".html?route=" + encodeURIComponent(t.id);
  function X() {
    ((j.innerHTML = `<div class="chip">OPEN ATLAS\u3000 /\u3000 ${M.length} \u6761\u6863\u6848</div><h1>${S ? "\u9009\u62E9\u8BA1\u5212\u8DEF\u7EBF" : "\u63A2\u7D22\u8DEF\u7EBF"}</h1>
<input id="q" type="search" placeholder="\u8DEF\u7EBF\u3001\u57CE\u5E02\u3001\u6CBF\u9014\u5730\u70B9" aria-label="\u641C\u7D22\u8DEF\u7EBF">
<div class="flex"><select aria-label="\u5730\u533A" id="area"><option value="">\u5168\u90E8\u5730\u533A</option><option>\u5185\u5730</option><option>\u9999\u6E2F</option><option>\u53F0\u6E7E</option><option>\u7F8E\u56FD</option></select><select aria-label="\u91CC\u7A0B" id="km"><option>\u5168\u90E8\u8DDD\u79BB</option><option>\u2264 5 km</option><option>5\u201315 km\uFF08\u542B\uFF09</option><option>\u8D85\u8FC7 15 km</option></select><select id="mode" aria-label="\u8D44\u6599"><option>\u5168\u90E8\u8D44\u6599</option><option>\u5B98\u65B9 GPX</option><option>\u9644\u6E38\u8BB0</option><option>\u4E24\u9875\u91CC\u7A0B\u76F8\u7B26</option><option>\u6570\u636E\u5F85\u6838</option><option>\u6682\u505C\u89C4\u5212</option><option>\u672C\u673A\u8BA1\u5212</option><option>\u9A91\u884C</option><option>本机收藏</option></select></div>
<div class="flex"><select aria-label="排序" id="order"><option value="">默认顺序</option><option value="asc">短途优先</option><option value="desc">长途优先</option></select>
<button id="reset">重置条件</button><a href="?mode=8">本机收藏</a><a href="?mode=6">本机计划</a></div>
<div id="results" aria-live="polite"></div>`),
      (o("q").value = x.get("q") || ""),
      (o("area").value = x.get("area") || ""),
      (o("km").selectedIndex = +x.get("km") || 0),
      (o("mode").selectedIndex = +x.get("mode") || 0));
    for (const id of ["km","area","mode"]) if(o(id).selectedIndex<0) o(id).selectedIndex=0;
    o("order").value=["asc","desc"].includes(x.get("order"))?x.get("order"):"";
    let t = Math.min(396,Math.max(12,parseInt(x.get("limit"),10)||12));
    o("reset").onclick=()=>location.assign(location.pathname);
    function n() {
      let a = o("q").value.trim().toLowerCase(),
        r = o("area").value,
        m = o("km").selectedIndex,
        p = o("mode").selectedIndex,
        d = M.filter(
          (e) =>
            (!r || e.region === r) &&
            [!0, e.km && e.km <= 5, e.km > 5 && e.km <= 15, e.km > 15][m] &&
            [
              !0,
              e.gpx,
              e.note,
              e.match,
              e.conflict,
              e.blocked,
              p === 6 && B("trip:" + e.id),
              e.sport === "\u9A91\u884C",
            p === 8 && B("favorite:" + e.id),
            ][p] &&
            a
              .split(/\s+/)
              .every((c) =>
                [
                  e.original,
                  e.area,
                  e.title,
                  e.region,
                  e.via,
                  e.id,
                  ...(e.fac || []),
                ]
                  .join(" ")
                  .toLowerCase()
                  .includes(c),
              ),
        );
      const order=o("order").value;
      if(order) d.sort((a,b)=>a.km==null?Number(b.km!=null):b.km==null?-1:(a.km-b.km)*(order==="asc"?1:-1));
      (history.replaceState(
        null,
        "",
        "?" + new URLSearchParams({ q: o("q").value, area: r, km: m, mode: p, order, limit:t }),
      ),
        (o("results").innerHTML =
          `<p class="muted">${d.length} \u6761\u8BB0\u5F55 \xB7 \u540C\u540D\u652F\u7EBF\u6309\u6765\u6E90\u7F16\u53F7\u533A\u5206</p><div class="grid">${d
            .slice(0, t)
            .map(
              (e) =>
                `<a class="card" id="row-${s(e.id)}" href="${U(e)}&amp;list=${encodeURIComponent(location.search)}"><article><div class="row"><small>${s(e.area)}</small>${G(e)}</div><h3>${s(e.title)}</h3>${s([q(e), e.duration, e.sport].filter(Boolean).join("\u3000\xB7\u3000"))} <b>\u2197</b><br><small>${s(e.id)}</small></article></a>`,
            )
            .join(
              "",
            )}</div>${d.length > t ? '<button id="more">\u518D\u770B 12 \u6761</button>' : d.length ? "" : "\u6CA1\u6709\u627E\u5230\u3002\u8BD5\u8BD5\u7F29\u77ED\u5173\u952E\u8BCD\u6216\u6E05\u9664\u7B5B\u9009\u3002"}`),
        o("more") &&
          (o("more").onclick = () => {
            ((t += 12), n());
          }));
    }
    for (let a of ["q", "area", "km", "mode","order"])
      o(a).oninput = event => {
        if(event.isComposing) return;
        ((t = 12), n());
      };
    o("q").oncompositionend=()=>o("q").oninput({});
    n();
    const selected = document.getElementById(location.hash.slice(1));
    if (selected && selected.matches("#results .card")) selected.focus();
  }
  function _(t) {
    let n = t.flat(),
      a = n.map((c) => c[0]),
      r = n.map((c) => c[1]),
      m = Math.min(...a),
      p = Math.min(...r),
      d = Math.max(...a) - m,
      e = Math.max(...r) - p;
    return (
      '<svg viewBox="0 0 540 200" aria-label="\u7EBF\u8DEF\u6216\u6D77\u62D4\u793A\u610F">' +
      t
        .map(
          (c) =>
            '<polyline fill="none" stroke="#f0ff24" stroke-width="2.5" points="' +
            c
              .map(([h, $]) => [
                15 + (510 * (h - m)) / (d || 1),
                185 - (170 * ($ - p)) / (e || 1),
              ])
              .join(" ") +
            '"/>',
        )
        .join("") +
      "</svg>"
    );
  }
  var A = (t) => {
    var n, a;
    return [
      t.org + " " + t.url,
      t.detail,
      (n = t.note) == null ? void 0 : n.join(" "),
      (a = t.other) == null ? void 0 : a.join(" "),
      t.gpx,
    ].filter(Boolean).join(`
`);
  };
  function J(t) {
    var a, r;
    document.title = t.title + " \xB7 \u5C71\u5916\u5C71";
    let n = t.checked || C;
    ((j.innerHTML = `<a href="routes.html">\u2039 \u8DEF\u7EBF\u5E93</a>\u3000${s(t.area)}<h1>${s(t.title)}</h1><h3>${s([q(t), t.duration, t.difficulty, t.sport].filter(Boolean).join("\u3000\xB7\u3000"))}</h3>
${G(t)}<p>${s(t.via)}</p>
${t.blocked ? '<section class="warn">\u7BA1\u7406\u4FE1\u606F\u6709\u5F02\u5E38\u6216\u9650\u5236\uFF0C\u5DF2\u505C\u7528\u672C\u8DEF\u7EBF\u7684\u8BA1\u5212\u5165\u53E3\u3002<p>' + s(t.notice || t.access || "\u9700\u5411\u7BA1\u7406\u5355\u4F4D\u6838\u5B9E") + "</p></section>" : S ? '<section id="trip"></section>' : '<a class="btn" href="plan.html?route=' + encodeURIComponent(t.id) + '">\u5236\u4F5C\u884C\u7A0B\u8349\u7A3F \u2192</a>'}
<section><h2>\u8DEF\u7EBF\u4F9D\u636E</h2><small>\u6863\u6848 v${t.rev}\u3000\xB7\u3000${s(t.id)}\u3000\xB7\u3000\u8D44\u6599\u6279\u6B21 ${s(n.slice(0, 10))}</small>
<p>${w(t.url, t.org)}\u3000${q(t)}</p>
${t.detail ? `<p>${w(t.detail, "\u7BA1\u7406\u5355\u4F4D\u539F\u9875")}\u3000${t.second != null ? t.second + " km" : ""} ${t.match ? " \xB7 \u4E24\u9875\u76F8\u7B26\uFF0C\u53EF\u80FD\u540C\u6E90" : ""}</p>` : ""}
${t.note ? `<p>${w(t.note[1], t.note[0])}\u3000${t.note[2]} km<br>${s(t.note[3])} \u91CC\u7A0B\u53EF\u80FD\u5F15\u7528\u5B98\u65B9\u6570\u636E\u3002</p>` : ""}
${t.other ? w(t.other[1], t.other[0]) : ""}
<p>${t.measured ? "\u6309\u516C\u5F00\u7EBF\u5F62\u590D\u7B97 " + t.measured + " km\uFF0C" + t.segments + " \u6BB5\uFF0C\u6BB5\u5185\u6700\u5927\u70B9\u8DDD " + t.gap + " km\u3002" : "\u672A\u6536\u5F55\u7EBF\u8DEF\u5750\u6807\u3002"}</p>
${t.conflict ? '<p class="warn">\u6570\u503C\u5B58\u5728\u5DEE\u5F02\u6216\u5750\u6807\u95F4\u9694\u8FC7\u5927\uFF0C\u53EF\u80FD\u6D89\u53CA\u5F80\u8FD4\u3001\u652F\u7EBF\u6216\u91C7\u6837\u5DEE\u5F02\u3002\u8BF7\u5148\u6838\u5B9E\u8303\u56F4\uFF0C\u4E0D\u81EA\u52A8\u63A8\u7B97\u7528\u65F6\u3002</p>' : ""}
<p>${t.access ? "\u7BA1\u7406\u9875\u5FEB\u7167 \xB7 " + s(t.access) : "\u901A\u884C\u72B6\u6001\u672A\u786E\u8BA4"}\u3000${t.phone ? "\u54A8\u8BE2 " + s(t.phone) : ""}</p>
<small>${Date.now() - Date.parse(n) > 864e5 ? "\u5FEB\u7167\u5DF2\u8D85\u8FC7\u4E00\u5929\u3002" : ""}\u975E\u5B9E\u65F6\u8DEF\u51B5\uFF0C\u9700\u67E5\u6700\u65B0\u516C\u544A\u3002\u96BE\u5EA6\u91C7\u7528\u5404\u6765\u6E90\u81EA\u8EAB\u5206\u7EA7\u3002</small></section>
${((a = t.fac) != null && a.length) || t.surface || t.alt ? `<section><h2>\u6CBF\u7EBF\u8D44\u6599</h2>${s([t.surface, t.alt, t.permit ? "\u5165\u5C71\u7533\u8BF7 \xB7 " + t.permit : ""].filter(Boolean).join("\u3000"))}<p>${s((r = t.fac) == null ? void 0 : r.join("\u3001"))}</p><small>\u6807\u6CE8\u70B9\u548C\u8BBE\u65BD\u4EE5\u73B0\u573A\u60C5\u51B5\u4E3A\u51C6\u3002</small></section>` : ""}
${t.lines ? "<section><h2>\u7EBF\u8DEF\u5F62\u72B6</h2>" + _(t.lines) + "<small>\u7B80\u5316\u793A\u610F\uFF0C\u6A2A\u7EB5\u5206\u522B\u7F29\u653E\u3002</small></section>" : ""}
${t.gpx ? `<section><h2>\u6D77\u62D4\u5256\u9762</h2>${_([t.profile.map((m, p) => [p, m])])}<p>${t.low}\u2013${t.high} \u7C73\u3000\xB7\u3000${t.count} \u70B9\u3000\xB7\u3000\u590D\u7B97 ${t.gkm} km</p>${w(t.gpx, "\u539F\u59CB GPX")}<p class="muted">\u6A2A\u8F74\u6309\u91C7\u6837\u987A\u5E8F\u3002GPX \u4E0E\u9875\u9762\u7EBF\u5F62\u6765\u81EA\u540C\u4E00\u673A\u6784\uFF0C\u4E0D\u80FD\u8BC1\u660E\u6709\u72EC\u7ACB\u5B9E\u8D70\u8005\u3002</p></section>` : ""}
<section><details id="compare"></details></section><section><h2>\u5730\u70B9\u4E0E\u5929\u6C14</h2><div id="weather"></div></section>`),
      S && !t.blocked && W(t),
      H(t, o("compare")),
      V(t));
    const back = j.querySelector("a");
    const list = x.get("list") || "";
    const query = list.startsWith("?") ? "?" + new URLSearchParams(list) : "";
    const link = U(t) + "&list=" + encodeURIComponent(query);
    const fromRoute = S && x.get("from")==="detail";
    back.href = fromRoute ? link.replace("plan.html","routes.html") :
      (S?"plan.html":"routes.html") + query + "#row-" + encodeURIComponent(t.id);
    back.textContent = fromRoute ? "‹ 返回路线详情" : S ? "‹ 选择计划路线" : "‹ 路线库";
    const plan = j.querySelector("a.btn");
    if (plan && !S) plan.href = link.replace("routes.html","plan.html") + "&from=detail";
    const fav=document.createElement("button"), key="favorite:"+t.id;
    const update=()=>{
      fav.textContent=B(key)?"已收藏 · 取消":"收藏到本机";
      fav.setAttribute("aria-pressed", String(!!B(key)));
    };
    fav.onclick=()=>{
      try { if(B(key)) localStorage.removeItem(key); else localStorage.setItem(key,"1"); update(); }
      catch { fav.textContent="本机存储不可用"; }
    };
    fav.id="favorite"; update(); j.querySelector("h3").after(fav);
    const nearby=document.createElement("a");
    nearby.href="#weather"; nearby.textContent=" 地图、天气与周边服务 ↓";
    fav.after(nearby);
    if (location.hash==="#weather") requestAnimationFrame(()=>o("weather").scrollIntoView());
    j.routeRecord=t;
    document.dispatchEvent(new CustomEvent("route-ready",{detail:t}));
  }
  function V(t) {
    var r, m, p, d;
    o("weather").innerHTML =
      (t.point
        ? w(
            "https://www.openstreetmap.org/?mlat=" +
              t.point[0] +
              "&mlon=" +
              t.point[1] +
              "#map=14/" +
              t.point.join("/"),
            t.approx
              ? (t.city || "") +
                  "\u533A\u57DF\u53C2\u8003\u70B9\uFF0C\u975E\u8DEF\u7EBF\u5750\u6807"
              : "\u7EBF\u8DEF\u9996\u4E2A\u5750\u6807\uFF0C\u975E\u786E\u8BA4\u5165\u53E3",
          )
        : "\u6CA1\u6709\u5DF2\u6838\u5750\u6807\uFF0C\u53EF\u81EA\u884C\u8F93\u5165\u67E5\u8BE2\u70B9\u3002") +
      `<div class="grid pair"><label>\u7EAC\u5EA6<input id="lat" type="number" min="-90" max="90" step="any" value="${(m = (r = t.point) == null ? void 0 : r[0]) != null ? m : ""}"></label><label>\u7ECF\u5EA6<input id="lon" type="number" min="-180" max="180" step="any" value="${(d = (p = t.point) == null ? void 0 : p[1]) != null ? d : ""}"></label></div><button id="check">\u67E5\u672A\u6765 7 \u5929</button><div id="forecast" aria-live="polite"></div><p><small>${w("https://open-meteo.com/", "Open-Meteo")} \xB7 \u67E5\u8BE2\u65F6\u53D1\u9001\u4E0A\u65B9\u5750\u6807\u3002\u7F51\u683C\u9884\u62A5\u4E0D\u4EE3\u8868\u5C71\u9876\u5B9E\u51B5\u3002${t.city ? w("https://www.geonames.org/" + t.cityId, "\u5730\u540D\u5750\u6807 \xB7 GeoNames") : ""}</small></p>`;
    let n = o("check"),
      a = o("forecast");
    ((o("lat").oninput = o("lon").oninput = () => (a.textContent = "")),
      (n.onclick = async () => {
        let e = o("lat").value,
          c = o("lon").value;
        if (!e || !c || Math.abs(e) > 90 || Math.abs(c) > 180) {
          a.textContent = "\u8BF7\u6838\u5BF9\u7ECF\u7EAC\u5EA6";
          return;
        }
        let h = [
            "temperature_2m_min",
            "temperature_2m_max",
            "precipitation_sum",
            "wind_speed_10m_max",
          ],
          $ =
            "https://api.open-meteo.com/v1/forecast?latitude=" +
            e +
            "&longitude=" +
            c +
            "&daily=" +
            h.join(",") +
            "&timezone=auto";
        ((n.disabled = o("lat").disabled = o("lon").disabled = !0),
          (a.textContent = "\u67E5\u8BE2\u4E2D\u2026"));
        let u = new AbortController(),
          b = setTimeout(() => u.abort(), 12e3);
        try {
          let i = await fetch($, { signal: u.signal, cache: "no-store" });
          if (!i.ok) throw Error();
          let { daily: l, timezone: v, utc_offset_seconds: f } = await i.json(),
            y = new Date(Date.now() + f * 1e3).toISOString().slice(0, 10);
          if (l.time[0] !== y || l.time.length !== 7) throw Error();
          a.innerHTML =
            "<p>" +
            s(v) +
            " \xB7 \u65E5\u4F4E\u6E29 / \u9AD8\u6E29 \xB7 \u964D\u6C34 \xB7 \u6700\u5927\u98CE\u901F</p>" +
            l.time
              .map((k, g) => {
                let [T, L, N, P] = h.map((F) => l[F][g]);
                return (
                  "<p>" +
                  s(k) +
                  "\u3000" +
                  ([T, L, N, P].every(Number.isFinite)
                    ? T +
                      " / " +
                      L +
                      " \xB0C\u3000" +
                      N +
                      " mm\u3000" +
                      P +
                      " km/h"
                    : "\u6570\u636E\u4E0D\u5168") +
                  "</p>"
                );
              })
              .join("");
        } catch {
          a.innerHTML =
            "\u672A\u53D6\u5F97\u5F53\u65E5\u6709\u6548\u9884\u62A5\u3002" +
            w($, "\u68C0\u67E5\u6E90\u7AD9\u6570\u636E");
        } finally {
          (clearTimeout(b),
            (n.disabled = o("lat").disabled = o("lon").disabled = !1));
        }
      }));
  }
  function W(t) {
    var u, b;
    let n = "trip:" + t.id,
      a = {};
    try {
      a = JSON.parse(B(n)) || {};
    } catch {}
    let r = [
        "\u65E5\u671F",
        "\u5F53\u5730\u51FA\u53D1\u65F6\u95F4",
        "\u4EBA\u6570",
        "\u5929\u6570",
        "\u9996\u65E5\u6D3B\u52A8\u5C0F\u65F6",
        "\u4F11\u606F\u5206\u949F",
      ],
      m = ["date", "start", "people", "days", "hours", "rest"],
      p =
        !t.conflict &&
        ((u = t.duration) == null ? void 0 : u.match(/^([\d.]+) (小时|分钟)$/)),
      d = [
        "",
        "08:00",
        1,
        1,
        p ? +p[1] / (p[2] === "\u5206\u949F" ? 60 : 1) : "",
        30,
      ];
    o("trip").innerHTML =
      `<h2>\u884C\u7A0B\u8349\u7A3F</h2><p class="warn">${t.conflict ? "\u91CC\u7A0B\u6216\u8F68\u8FF9\u5F85\u6838\u3002" : ""}${t.wide ? "\u957F\u7EBF\u9700\u81EA\u884C\u5206\u6BB5\u3002" : ""}\u901A\u884C\u3001\u64A4\u79BB\u70B9\u4E0E\u63A5\u9A73\u9700\u53E6\u884C\u786E\u8BA4\u3002</p>
<form id="form"><div class="grid pair">${m
        .map((i, l) => {
          var v;
          return `<label>${r[l]}<input required id="${i}" type="${["date", "time"][l] || "number"}" ${l >= 2 ? 'min="' + [0, 0, 1, 1, 0.01, 0][l] + '" max="' + [0, 0, 50, 365, 24, 600][l] + '"' : ""} step="${l === 4 ? "any" : l === 1 ? "60" : "1"}" value="${s((v = a[i]) != null ? v : d[l])}"></label>`;
        })
        .join("")}</div><p id="eta"></p>
<label>\u5206\u6BB5\u5B89\u6392\u3001\u8865\u7ED9\u4E0E\u64A4\u79BB<textarea id="memo" rows="4" maxlength="4000">${s((b = a.memo) != null ? b : t.via)}</textarea></label>
<details><summary>\u5DF2\u5907\u9F50\u7684\u88C5\u5907\uFF08\u5168\u961F\uFF09</summary><div id="gear"></div></details>
<h3>\u5168\u961F\u9884\u7B97\u8BD5\u7B97</h3><div id="prices"></div><small>\u91C7\u7528\u5185\u7F6E\u4EBA\u6C11\u5E01\u4F30\u4EF7\uFF0C\u975E\u5546\u5BB6\u62A5\u4EF7\u3002\u88C5\u5907\u6E05\u5355\u4EC5\u4E3A\u9884\u7B97\u793A\u4F8B\u3002</small><p class="flex"><button class="main">\u5B58\u5230\u672C\u673A</button><button id="download" type="button">\u5BFC\u51FA\u6587\u672C</button></p><div id="msg" role="status"></div></form>`;
    let e = new Set(a.owned || []),
      c = "";
    function h() {
      o("msg").textContent = "";
      let i = +o("people").value,
        l = { ...t, days: +o("days").value };
      if (!o("people").checkValidity() || !o("days").checkValidity()) {
        o("prices").textContent =
          "\u8BF7\u68C0\u67E5\u4EBA\u6570\u548C\u5929\u6570";
        return;
      }
      let [v, f] = o("start").value.split(":").map(Number),
        y =
          v * 60 +
          f +
          Math.round(+o("hours").value * 60) +
          Number(o("rest").value);
      ((o("eta").textContent =
        o("hours").value && Number.isFinite(y)
          ? "\u6309\u8F93\u5165\u9884\u8BA1\u9996\u65E5\u7ED3\u675F\u4E8E " +
            (y >= 1440 ? "\u6B21\u65E5 " : "") +
            String(Math.floor(y / 60) % 24).padStart(2, "0") +
            ":" +
            String(y % 60).padStart(2, "0")
          : "\u8BF7\u586B\u5199\u9996\u65E5\u6D3B\u52A8\u65F6\u957F"),
        (o("gear").innerHTML = E(l)
          .map(
            (g) =>
              `<label><input type="checkbox" value="${s(g.name)}" ${e.has(g.name) ? "checked" : ""}> ${s(g.name)}</label>`,
          )
          .join("")));
      let k = O(l, i, Object.fromEntries([...e].map((g) => [g, i])));
      ((c = k.map((g) => g.name + " \xA5" + g.total).join(" / ")),
        (o("prices").innerHTML = k
          .map(
            (g) =>
              "<details><summary>" +
              g.name +
              "\u3000\xA5" +
              g.total +
              "\u3000\u4EBA\u5747 \xA5" +
              (g.total / i).toFixed(2) +
              "</summary>" +
              I.map((T, L) => T + " \xA5" + g.rows[L]).join("\u3000") +
              "</details>",
          )
          .join("")));
    }
    ((o("gear").onchange = (i) => {
      (e[i.target.checked ? "add" : "delete"](i.target.value), h());
    }),
      (o("form").oninput = (i) => {
        i.target.type !== "checkbox" && h();
      }),
      h());
    const form = o("form");
    form.routeRecord = t;
    form.addEventListener("trip-restore", event => {
      e = new Set(event.detail.split("、").filter(Boolean));
      h();
    });
    document.dispatchEvent(new CustomEvent("trip-ready", { detail:t }));
    let $ = () =>
      Object.fromEntries([...m, "memo"].map((i) => [i, o(i).value]));
    ((o("form").onsubmit = (i) => {
      i.preventDefault();
      try {
        (localStorage.setItem(n, JSON.stringify({ ...$(), owned: [...e] })),
          form.dispatchEvent(new Event("trip-saved")),
          (o("msg").textContent =
            "\u5DF2\u4FDD\u5B58\uFF0C\u53EF\u4ECE\u300C\u672C\u673A\u8BA1\u5212\u300D\u7B5B\u9009\u627E\u56DE\u3002"));
      } catch {
        o("msg").textContent =
          "\u672C\u673A\u5B58\u50A8\u4E0D\u53EF\u7528\uFF0C\u8BF7\u5BFC\u51FA\u6587\u672C\u3002";
      }
    }),
      (o("download").onclick = () => {
        if (!o("form").reportValidity()) return;
        let i = [
            t.title,
            t.area,
            q(t),
            z(t),
            "\u4EC5\u4F9B\u7814\u7A76\uFF0C\u9700\u786E\u8BA4\u901A\u884C\u3001\u5929\u6C14\u548C\u64A4\u79BB\uFF0C\u4E0D\u80FD\u5BFC\u822A\u3002",
            ...m.map((v, f) => r[f] + " " + o(v).value),
            o("eta").textContent,
            o("memo").value,
            "\u5DF2\u5907 " + [...e].join("\u3001"),
            "\u4F30\u7B97 " + c,
            C,
            A(t),
          ].join(`
`),
          l = document.createElement("a");
        ((l.href = URL.createObjectURL(
          new Blob([i], { type: "text/plain;charset=utf-8" }),
        )),
          (l.download = t.title + ".txt"),
          l.click(),
          setTimeout(() => URL.revokeObjectURL(l.href), 5e3));
      }));
  }
  function Y() {
    let t = (n) => M.filter((a) => a[n]).length;
    j.innerHTML = `<div class="chip">OPEN ATLAS</div><h1>\u6570\u636E\u4E0E\u6838\u9A8C</h1><p>\u6279\u6B21 ${s(C)}\u3000\xB7\u3000\u79BB\u7EBF\u6574\u7406\uFF0C\u7F51\u9875\u8BFB\u53D6\u5FEB\u7167</p>
<section><h2>${M.length} \u6761\u6863\u6848 \xB7 ${t("measured")} \u6761\u53EF\u590D\u7B97</h2><p>${["\u5185\u5730", "\u9999\u6E2F", "\u53F0\u6E7E", "\u7F8E\u56FD"].map((n) => '<a href="routes.html?area=' + n + '">' + n + " " + M.filter((a) => a.region === n).length + "</a>").join("\u3000")}</p><p>${[
      [1, "gpx", "\u4EFD\u5B98\u65B9 GPX"],
      [2, "note", "\u6761\u9644\u6E38\u8BB0"],
      [3, "match", "\u6761\u4E24\u9875\u91CC\u7A0B\u76F8\u7B26"],
      [4, "conflict", "\u6761\u6570\u636E\u5F85\u6838"],
      [5, "blocked", "\u6761\u6682\u505C\u89C4\u5212"],
    ]
      .map(
        ([n, a, r]) =>
          '<a href="routes.html?mode=' + n + '">' + t(a) + " " + r + "</a>",
      )
      .join(
        "\u3000",
      )}</p>\u6807\u7B7E\u53EF\u91CD\u53E0\u3002\u5404\u6761\u5747\u6709\u6765\u6E90\uFF0C\u5C1A\u65E0\u7ECF\u72EC\u7ACB\u5B9E\u8D70\u8F68\u8FF9\u5B8C\u6574\u6838\u9A8C\u7684\u8DEF\u7EBF\u3002</section>
<section><h2>\u5982\u4F55\u6838\u5BF9</h2>\u540C\u4E00\u6765\u6E90\u6309\u7F16\u53F7\u53BB\u91CD\u3002\u6309\u7403\u9762\u8DDD\u79BB\u7D2F\u52A0\u5404\u6BB5\u76F8\u90BB\u5750\u6807\uFF0C\u4E0D\u8FDE\u63A5\u5206\u6BB5\u3002\u590D\u7B97\u5DEE\u503C\u540C\u65F6\u8D85\u8FC7 100 \u7C73\u548C 10%\uFF0C\u6216\u6BB5\u5185\u70B9\u8DDD\u8D85\u8FC7 2 \u516C\u91CC\uFF0C\u6807\u8BB0\u5F85\u6838\u3002\u4E24\u9875\u91CC\u7A0B\u5BB9\u5DEE 10 \u7C73\u3002\u516C\u544A\u6709\u9650\u5236\u3001\u7BA1\u7406\u72B6\u6001\u5F02\u5E38\u6216\u6570\u636E\u72B6\u6001\u4E3A 0 \u65F6\u6682\u505C\u89C4\u5212\u3002\u672A\u89E6\u53D1\u89C4\u5219\u4E0D\u4EE3\u8868\u5F00\u653E\u3002<p>\u5B98\u65B9 GPX\u3001\u7F51\u7AD9\u7EBF\u5F62\u6216\u8F6C\u8F7D\u540C\u4E00\u91CC\u7A0B\u53EF\u80FD\u540C\u6E90\u3002\u5386\u53F2\u6E38\u8BB0\u4EC5\u4F5C\u7ECF\u9A8C\u53C2\u8003\uFF0C\u672A\u6838\u9A8C\u4F5C\u8005\u8EAB\u4EFD\u3002</p></section>
<section>\u672C\u5E94\u7528\u5305\u542B\u4EA4\u901A\u90E8\u89C2\u5149\u7F72\u63D0\u4F9B\u7684\u300C${w("https://data.gov.tw/dataset/41653", "\u6B65\u9053")}\u300D\u8D44\u6599\uFF0C\u4F9D${w("https://data.gov.tw/license", "\u653F\u5E9C\u8CC7\u6599\u958B\u653E\u6388\u6B0A\u689D\u6B3E\u7B2C1\u7248")}\u4F7F\u7528\u3002ZENITH \u8FDB\u884C\u4E86\u7B80\u7E41\u8F6C\u6362\u3001\u8DDD\u79BB\u8BA1\u7B97\u4E0E\u7B5B\u9009\u3002<p>\u9999\u6E2F\u8D44\u6599\u6765\u81EA${w("https://www.hiking.gov.hk/trail", "\u6E14\u519C\u81EA\u7136\u62A4\u7406\u7F72 \xB7 \u90CA\u91CE\u4E50\u884C")}\u3002\u5176\u4ED6\u51FA\u5904\u89C1\u5404\u6863\u6848\u3002\u793E\u533A\u4E0E\u65E7\u5DE5\u4F5C\u53F0\u4ECD\u4E3A\u72EC\u7ACB\u6F14\u793A\u3002</p></section>`;
  }
  function Z() {
    j.innerHTML =
      '<h1>\u6237\u5916\u77E5\u8BC6\u68C0\u7D22</h1><p>\u68C0\u7D22\u56E2\u961F\u6559\u5B66\u8D44\u6599\uFF0C\u6838\u5BF9\u5F15\u6587\u3002\u8DEF\u7EBF\u8BF7\u5230 <a href="routes.html">\u8DEF\u7EBF\u5E93</a> \u67E5\u8BE2\u3002</p><form id="search"><input id="q" required placeholder="\u4F8B\u5982\uFF0C\u9AD8\u539F\u5F92\u6B65\u600E\u4E48\u9884\u9632\u6025\u6027\u9AD8\u5C71\u75C5\uFF1F"><button class="main">\u67E5\u627E\u4F9D\u636E</button></form><div id="answer" aria-live="polite"></div>';
    const button=o("search").querySelector("button");
    o("q").setAttribute("aria-label","知识检索问题");
    o("q").maxLength=200;
    o("search").onsubmit = async a => {
        if(button.disabled){a.preventDefault();return;}
        a.preventDefault();
        let r = o("q").value.trim(),
          m = o("answer");
        if(r.length<2){m.textContent="请至少输入两个字符。";o("q").focus();return;}
        o("q").readOnly=button.disabled=true;
        m.textContent = "\u68C0\u7D22\u4E2D\u2026";
        let p = /高山病|高原|高反/.test(r)
          ? "<section>\u524D\u5F80\u9AD8\u6D77\u62D4\u5730\u533A\u5E94\u9010\u6B65\u9002\u5E94\uFF0C\u5C3D\u91CF\u907F\u514D\u4ECE\u4F4E\u6D77\u62D4\u4E00\u5929\u5185\u76F4\u63A5\u5230\u7EA6 2750 \u7C73\u6216\u66F4\u9AD8\u5904\u8FC7\u591C\u3002" +
            w(
              "https://wwwnc.cdc.gov/travel/page/travel-to-high-altitudes/",
              "\u7F8E\u56FD\u75BE\u63A7\u4E2D\u5FC3 \xB7 \u9AD8\u6D77\u62D4\u65C5\u884C",
            ) +
            "</section>"
          : "";
        try {

          let e = (
            await (
              await fetch("/api/knowledge/ask", {
                signal:AbortSignal.timeout(15000),
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ query: r, top_k: 5 }),
              })
            ).json()
          ).data.answer;
          m.innerHTML =
            p +
            (e.grounded
              ? e.citations
                  .map(
                    (c) =>
                      "<section><b>" +
                      s(c.doc_title) +
                      " \xB7 " +
                      s(c.heading) +
                      "</b><p>" +
                      s(c.quote) +
                      "</p><small>\u56E2\u961F\u6559\u5B66\u6458\u5F55 \xB7 " +
                      s(c.chunk_id) +
                      "</small></section>",
                  )
                  .join("")
              : "\u6CA1\u6709\u8DB3\u591F\u4F9D\u636E\u3002");
        } catch {
          m.innerHTML =
            p +
            "\u6559\u5B66\u8D44\u6599\u672A\u80FD\u52A0\u8F7D\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002";
        } finally { o("q").readOnly=button.disabled=false; }
      };
  }
  async function K() {
    if (/^\/ask(?:\.html)?$/.test(location.pathname)) return Z();
    if (
      (({ rows: M, stamp: C } = await (await fetch("routes-v3.json")).json()),
      x.has("info"))
    )
      return Y();
    if (!S && !x.has("route") && x.has("track")) {
      j.innerHTML='<a href="routes.html">‹ 路线库</a><h1>用户轨迹</h1><p>仅展示原始文件的采样轨迹，未关联路线档案。请勿用于导航。</p>';
      return;
    }
    if (!x.has("route")) {
      X();
      if(!S) j.insertAdjacentHTML("beforeend",'<section><h2>用户提供的 GPX</h2><a href="routes.html?track=app-wutaishan">五台山冬季大朝台</a>　<a href="routes.html?track=app-jiyuan">济源市骑行</a></section>');
      return;
    }
    let n = M.find((a) => a.id === x.get("route"));
    n
      ? J(n)
      : (j.innerHTML =
          '\u672A\u627E\u5230\u6B64\u6863\u6848\u3002<a href="routes.html">\u8FD4\u56DE\u641C\u7D22</a>');
  }
  K().catch(
    () =>
      (j.innerHTML =
        '\u672A\u80FD\u52A0\u8F7D\u6863\u6848\u3002<button onclick="location.reload()">\u91CD\u65B0\u52A0\u8F7D</button>'),
  );
})();
