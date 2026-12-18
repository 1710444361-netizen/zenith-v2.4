import { readFile, writeFile } from "node:fs/promises";
const file = new URL(
  "../live/public/_next/static/chunks/app/layout-16dab0e87f37b4e1.js",
  import.meta.url,
);
const src = await readFile(file, "utf8");
if (!src.includes("zenith-shell-mounted")) {
  const hook = "(0,r.usePathname)()";
  const mount = "function p(e){document.documentElement.dataset.theme=";
  if (src.split(hook).length !== 4 || !src.includes(mount))
    throw Error("Export layout changed: recheck adapter");
  // The workbench was exported as root. Match the initial server path for all extension aliases.
  const path =
    "(" +
    hook +
    '.replace(/(?:\\/index)?\\.html$/,"").replace(/\\/$/,"").replace(/^\\/workbench$/,"")||"/")';
  const js = src
    .replaceAll(hook, path)
    .replace(
      mount,
      'function p(e){window.zenithShellMounted=true;window.dispatchEvent(new Event("zenith-shell-mounted"));document.documentElement.dataset.theme=',
    )
    .replaceAll('href:"/settings",', 'href:"/settings",prefetch:false,')
    .replaceAll('href:"/login",', 'href:"/login",prefetch:false,')
    .replaceAll('href:"/register",', 'href:"/register",prefetch:false,');
  await writeFile(file, js);
}
// Map controls link to the static preferences page. Avoid requesting a nonexistent RSC payload.
const mapFile = new URL(
  "../live/public/_next/static/chunks/6348-bd5e8b05d331ae38.js",
  import.meta.url,
);
const map = await readFile(mapFile, "utf8");
const updated = map.replace(
  'href:"/settings","aria-label"',
  'href:"/settings",prefetch:false,"aria-label"',
);
if (updated !== map) await writeFile(mapFile, updated);
