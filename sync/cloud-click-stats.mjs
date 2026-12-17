// 生产 Supabase 点击聚合：调用 security definer RPC zenith_click_stats（只返回聚合值）。
export async function cloudClickStats() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url?.startsWith("https://") || !key) throw Error("Configuration missing");

  const res = await fetch(url + "/rest/v1/rpc/zenith_click_stats", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: "Bearer " + key,
    },
    body: "{}",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error("Upstream unavailable");
  return res.json();
}
