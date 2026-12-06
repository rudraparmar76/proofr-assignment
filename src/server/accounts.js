import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { join } from "node:path";
import { promisify } from "node:util";
import { getSupabaseAdmin } from "./supabase.js";

const derive = promisify(scrypt);
export const cookieName = "introfolio_session";
export const lifetime = 60 * 60 * 24 * 7;
const root = () =>
  process.env.PROOFR_RUNTIME_DIR || join(process.cwd(), ".runtime");
const fingerprint = (token) => createHash("sha256").update(token).digest("hex");

export class AccountError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const normalize = (email) =>
  typeof email === "string" ? email.trim().toLowerCase() : "";
const directoryFor = (account) =>
  account.legacy ? root() : join(root(), "accounts", account.id);

export async function authenticate(action, input) {
  const email = normalize(input?.email),
    password = input?.password;
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    typeof password !== "string" ||
    !password.length ||
    password.length > 256
  )
    throw new AccountError("Enter a valid email and password.");
  if (action === "signup" && password.length < 12)
    throw new AccountError("Use at least 12 characters for your password.");

  const sb = getSupabaseAdmin();
  const now = Date.now();
  await sb.from("auth_window").delete().lte("until_ms", now);

  const bucket =
    action === "signup" ? "signup" : "login-" + fingerprint(email);
  const { data: win } = await sb
    .from("auth_window")
    .select("attempts,until_ms")
    .eq("bucket", bucket)
    .maybeSingle();

  const attempts = (win && win.until_ms > now ? win.attempts : 0) + 1;
  await sb.from("auth_window").upsert(
    { bucket, until_ms: win && win.until_ms > now ? win.until_ms : now + 900000, attempts },
    { onConflict: "bucket" },
  );
  if (attempts > 15)
    throw new AccountError(
      "Too many attempts. Try again in 15 minutes.",
      429,
    );

  const { data: current, error: lookupError } = await sb
    .from("account")
    .select("id,email,salt,verifier,legacy")
    .eq("email", email)
    .maybeSingle();
  if (lookupError) throw new AccountError("Could not reach account store.", 500);

  const salt =
    action === "login" && current
      ? current.salt
      : randomBytes(16).toString("hex");
  const verifier = await derive(password, salt, 64);

  if (
    action === "login" &&
    (!current ||
      !timingSafeEqual(verifier, Buffer.from(current.verifier, "hex")))
  )
    throw new AccountError("The email or password is incorrect.", 401);

  if (action === "signup" && current)
    throw new AccountError(
      "An account already uses this email. Log in to continue.",
      409,
    );

  const id = action === "signup" ? randomUUID() : current.id;
  const token = randomBytes(32).toString("hex");

  if (action === "signup") {
    const { error: insertError } = await sb.from("account").insert({
      id,
      email,
      salt,
      verifier: verifier.toString("hex"),
      legacy: false,
    });
    if (insertError) {
      if (insertError.code === "23505") {
        throw new AccountError(
          "An account already uses this email. Log in to continue.",
          409,
        );
      }
      throw new AccountError("Could not create account.", 500);
    }
  }

  await sb.from("session").delete().lte("expires", Date.now());
  const { error: sessionError } = await sb.from("session").insert({
    digest: fingerprint(token),
    account_id: id,
    expires: Date.now() + lifetime * 1000,
  });
  if (sessionError) throw new AccountError("Could not create session.", 500);

  if (action === "login") {
    await sb.from("auth_window").delete().eq("bucket", bucket);
  }
  return token;
}

export async function sessionAccount(token) {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return null;
  const sb = getSupabaseAdmin();
  const { data: session } = await sb
    .from("session")
    .select("account_id,expires,account(id,legacy)")
    .eq("digest", fingerprint(token))
    .gt("expires", Date.now())
    .maybeSingle();
  const account = session?.account;
  return account ? { id: account.id, directory: directoryFor(account) } : null;
}

export async function logout(token) {
  if (!token) return;
  const sb = getSupabaseAdmin();
  await sb.from("session").delete().eq("digest", fingerprint(token));
}

export async function accountDirectory(email, legacy) {
  const sb = getSupabaseAdmin();
  const { data: account } = await sb
    .from("account")
    .select("id,legacy")
    .eq("email", normalize(email))
    .maybeSingle();
  if (!account) throw new Error("Register this account first.");
  if (legacy !== undefined) {
    await sb
      .from("account")
      .update({ legacy: Boolean(legacy) })
      .eq("id", account.id);
    account.legacy = Boolean(legacy);
  }
  return directoryFor(account);
}
