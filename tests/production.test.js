import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, request } from "node:http";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

test("production server enforces origin, session and board boundaries", { timeout: 45000 }, async (t) => {
  // Never connect this smoke test to a developer's database or AI provider.
  let session;
  const db = createServer(async (req, res) => {
    const table = new URL(req.url, "http://localhost").pathname.split("/").pop();
    res.setHeader("Content-Type", "application/json");
    if (req.method === "GET") {
      const valid = table === "session" && session && req.url.includes(session.digest);
      return res.end(JSON.stringify(valid ? [{
        ...session, account: { id: session.account_id, legacy: false },
      }] : []));
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    if (table === "session" && req.method === "POST") session = JSON.parse(body);
    if (table === "session" && req.method === "DELETE" && req.url.includes("digest=")) session = null;
    res.writeHead(204).end();
  });
  const dbPort = await listen(db);
  t.after(() => db.close());
  const probe = createServer();
  const port = await listen(probe);
  await new Promise((done) => probe.close(done));
  const host = "introfolio-test.vercel.app";
  const child = spawn(process.execPath, [
    resolve("node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", String(port),
  ], {
    windowsHide: true, stdio: "inherit",
    env: {
      ...process.env, VERCEL: "1", VERCEL_ENV: "preview", VERCEL_URL: host,
      APP_ORIGIN: "", GROQ_API_KEY: "", SUPABASE_SECRET_KEY: "test-only",
      SUPABASE_URL: "http://127.0.0.1:" + dbPort,
    },
  });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
  });
  function call(path, body, cookie = "", origin = "https://" + host) {
    return new Promise((done, fail) => {
      const r = request({
        hostname: "127.0.0.1", port, path, method: body ? "POST" : "GET",
        headers: { host, origin, cookie, "content-type": "application/json" },
      }, (res) => {
        res.resume();
        res.once("end", () => done(res));
      });
      r.on("error", fail);
      r.end(body && JSON.stringify(body));
    });
  }
  for (let i = 0; i < 80; i++) {
    try { await call("/"); break; } catch {
      if (child.exitCode !== null) throw Error("Server exited during startup.");
      await delay(150);
    }
  }
  assert.equal((await call("/")).statusCode, 200);
  assert.equal((await call("/api/board")).statusCode, 401);
  const input = { email: "smoke@example.invalid", password: "synthetic-test-only" };
  assert.equal((await call("/api/auth/signup", input, "", "https://other.example")).statusCode, 403);
  const signup = await call("/api/auth/signup", input);
  assert.equal(signup.statusCode, 200);
  const [raw] = signup.headers["set-cookie"];
  for (const flag of [/; Secure/i, /; HttpOnly/i, /; SameSite=strict/i]) assert.match(raw, flag);
  const cookie = raw.split(";")[0];
  const board = await call("/api/board", undefined, cookie);
  assert.equal(board.statusCode, 200);
  assert.match(board.headers["cache-control"], /no-store/);
  assert.equal((await call("/api/board", { action: "delete" }, cookie)).statusCode, 401);
  assert.equal((await call("/api/auth/logout", {}, cookie)).statusCode, 200);
  assert.equal((await call("/api/board", undefined, cookie)).statusCode, 401);
});
