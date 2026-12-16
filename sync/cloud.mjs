export async function cloudRequest(input, token) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url?.startsWith("https://") || !anon || !key)
    throw Error("Configuration missing");
  async function send(path, body, access, apiKey = anon) {
    const headers = { "Content-Type": "application/json", apikey: apiKey };
    if (access) headers.Authorization = "Bearer " + access;
    const res = await fetch(url + path, {
      method: body ? "POST" : "GET",
      headers,
      body: body && JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      if (
        path.startsWith("/auth/") &&
        [400, 401, 403, 422].includes(res.status)
      )
        return null;
      throw Error("Upstream unavailable");
    }
    return res.status === 204 ? { ok: true } : res.json();
  }
  const { action, email, password, change } = input;
  if (action === "signup" || action === "login") {
    const session = await send(
      action === "signup"
        ? "/auth/v1/signup"
        : "/auth/v1/token?grant_type=password",
      { email, password },
    );
    if (!session) return null;
    if (!session.access_token) return { confirm: true };
    return {
      id: session.user.id,
      email: session.user.email,
      token: session.access_token,
    };
  }
  if (!token) return null;
  if (action === "logout")
    return send("/auth/v1/logout?scope=local", {}, token);
  const user = await send("/auth/v1/user", undefined, token);
  if (!user?.id) return null;
  return send(
    "/rest/v1/rpc/zenith_exchange",
    { account: user.id, change: change ?? null },
    key,
  );
}
