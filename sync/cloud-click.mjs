// 生产 Supabase 点击事件写入：走 security definer RPC zenith_click。
// owner 由可选 token 解析；匿名点击 owner 为 null。
export async function cloudClick(ev, ua, token) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url?.startsWith("https://") || !anon || !key)
    throw Error("Configuration missing");

  async function send(path, body, access, apiKey = anon) {
    const headers = { "Content-Type": "application/json", apikey: apiKey };
    if (access) headers.Authorization = "Bearer " + access;
    const res = await fetch(url + path, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw Error("Upstream unavailable");
    return res.json();
  }

  let owner = null;
  if (token) {
    const user = await send("/auth/v1/user", undefined, token);
    if (user?.id) owner = user.id;
  }
  const rpcBody = {
    account: owner,
    ev: { ...ev, ua },
  };
  // 用 service_role 调用 security definer RPC（owner 由后端注入，前端无法伪造）。
  return send("/rest/v1/rpc/zenith_click", rpcBody, undefined, key);
}
