import {
  randomUUID,
  randomBytes,
  createHash,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
const derive = promisify(scrypt);
const hash = (token) => createHash("sha256").update(token).digest("hex");

export async function openDatabase(folder) {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const db = new PGlite(folder);
  await db.exec(await readFile(path.join(process.cwd(), "schema.sql"), "utf8"));
  await db.exec(`
    create table if not exists accounts(id uuid primary key,email text unique,salt text,digest text);
    create table if not exists sessions(token text primary key,account uuid references accounts(id),expires timestamptz);
  `);
  return db;
}

export async function localRequest(db, input, token) {
  const { action, email, password, change } = input;
  if (action === "login" || action === "signup") {
    const account = (
      await db.query("select * from accounts where email=$1", [email])
    ).rows[0];
    const salt = account?.salt ?? randomBytes(16).toString("hex");
    const digest = await derive(password, salt, 64);
    let id = account?.id;
    if (action === "signup") {
      id = randomUUID();
      const created = await db.query(
        "insert into accounts values($1,$2,$3,$4) on conflict do nothing returning id",
        [id, email, salt, digest.toString("hex")],
      );
      if (!created.rows.length) return null;
    } else if (
      !account ||
      !timingSafeEqual(digest, Buffer.from(account.digest, "hex"))
    )
      return null;
    const secret = randomBytes(32).toString("hex");
    await db.query(
      "insert into sessions values($1,$2,now()+interval '7 days')",
      [hash(secret), id],
    );
    return { id, email, token: secret };
  }
  if (!token) return null;
  if (action === "logout") {
    await db.query("delete from sessions where token=$1", [hash(token)]);
    return { ok: true };
  }
  const session = (
    await db.query(
      "select account from sessions where token=$1 and expires>now()",
      [hash(token)],
    )
  ).rows[0];
  if (!session) return null;
  return (
    await db.query("select public.zenith_exchange($1,$2::jsonb) as result", [
      session.account,
      change ? JSON.stringify(change) : null,
    ])
  ).rows[0].result;
}
