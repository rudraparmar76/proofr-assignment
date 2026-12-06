import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";

const derive = promisify(scrypt);
export const cookieName = "introfolio_session";
export const lifetime = 60 * 60 * 24 * 7;
const root = () =>
  process.env.PROOFR_RUNTIME_DIR || join(process.cwd(), ".runtime");
const fingerprint = (token) => createHash("sha256").update(token).digest("hex");

function openAccounts() {
  mkdirSync(root(), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(root(), "accounts.sqlite"), {
    timeout: 5000,
  });
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS account (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, verifier TEXT NOT NULL,
      legacy INTEGER NOT NULL DEFAULT 0 CHECK(legacy IN (0,1))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS legacy_owner ON account(legacy) WHERE legacy=1;
    CREATE TABLE IF NOT EXISTS session (
      digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES account(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_window (bucket TEXT PRIMARY KEY, until_ms INTEGER NOT NULL, attempts INTEGER NOT NULL);
  `);
  return db;
}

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
  const db = openAccounts();
  try {
    const now = Date.now();
    db.prepare("DELETE FROM auth_window WHERE until_ms<=?").run(now);
    const bucket =
      action === "signup" ? "signup" : "login-" + fingerprint(email);
    const window = db
      .prepare(
        `INSERT INTO auth_window VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts`,
      )
      .get(bucket, now + 900000);
    if (window.attempts > 15)
      throw new AccountError(
        "Too many attempts. Try again in 15 minutes.",
        429,
      );
    const current = db
      .prepare("SELECT * FROM account WHERE email=?")
      .get(email);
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
    const id = action === "signup" ? randomUUID() : current.id;
    const token = randomBytes(32).toString("hex");
    db.exec("BEGIN IMMEDIATE");
    try {
      if (
        action === "signup" &&
        !db
          .prepare(
            "INSERT INTO account(id,email,salt,verifier) VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING",
          )
          .run(id, email, salt, verifier.toString("hex")).changes
      )
        throw new AccountError(
          "An account already uses this email. Log in to continue.",
          409,
        );
      db.prepare("DELETE FROM session WHERE expires<=?").run(Date.now());
      db.prepare("INSERT INTO session VALUES(?,?,?)").run(
        fingerprint(token),
        id,
        Date.now() + lifetime * 1000,
      );
      if (action === "login")
        db.prepare("DELETE FROM auth_window WHERE bucket=?").run(bucket);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return token;
  } finally {
    db.close();
  }
}

export function sessionAccount(token) {
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return null;
  const db = openAccounts();
  try {
    const account = db
      .prepare(
        "SELECT account.id,legacy FROM session JOIN account ON account.id=session.account_id WHERE digest=? AND expires>?",
      )
      .get(fingerprint(token), Date.now());
    return account
      ? { id: account.id, directory: directoryFor(account) }
      : null;
  } finally {
    db.close();
  }
}

export function logout(token) {
  if (!token) return;
  const db = openAccounts();
  try {
    db.prepare("DELETE FROM session WHERE digest=?").run(fingerprint(token));
  } finally {
    db.close();
  }
}

// Offline operator tools use the registered email. HTTP routes only accept a session.
export function accountDirectory(email, legacy) {
  const db = openAccounts();
  try {
    const account = db
      .prepare("SELECT id,legacy FROM account WHERE email=?")
      .get(normalize(email));
    if (!account) throw new Error("Register this account first.");
    if (legacy !== undefined) {
      db.prepare("UPDATE account SET legacy=? WHERE id=?").run(
        Number(legacy),
        account.id,
      );
      account.legacy = legacy;
    }
    return directoryFor(account);
  } finally {
    db.close();
  }
}
