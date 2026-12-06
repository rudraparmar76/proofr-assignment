import test from "node:test";
import assert from "node:assert/strict";
import { allowedRequest, trustedOrigin } from "../src/server/local-request.js";
import { pdfBytes } from "../src/pdf-limit.js";
import { readPdf } from "../src/server/intake.js";

const preview = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_URL: "build-1.vercel.app",
  VERCEL_BRANCH_URL: "feature.vercel.app",
  VERCEL_PROJECT_PRODUCTION_URL: "introfolio.example",
};
function req(host, origin = "https://" + host, method = "POST", type = "application/json") {
  return new Request("http://127.0.0.1/api/board", {
    method, headers: { host, origin, "content-type": type },
  });
}

test("local HTTP stays available without public deployment settings", () => {
  for (const host of ["localhost:3000", "127.0.0.1:3010", "[::1]:3000"]) {
    const r = req(host, "http://" + host);
    assert.equal(allowedRequest(r, {}), true);
    assert.equal(allowedRequest(r, preview), false);
  }
  assert.equal(allowedRequest(req("unknown.example"), {}), false);
});

test("only exact configured HTTPS hosts are trusted for their deployment", () => {
  const prod = { ...preview, VERCEL_ENV: "production" };
  for (const host of [preview.VERCEL_URL, preview.VERCEL_BRANCH_URL]) {
    assert.equal(trustedOrigin(req(host), preview), "https://" + host);
    assert.equal(allowedRequest(req(host), preview), true);
  }
  const custom = req("introfolio.example");
  assert.equal(allowedRequest(custom, prod), true);
  assert.equal(allowedRequest(custom, preview), false);
  assert.equal(allowedRequest(custom, { APP_ORIGIN: "https://introfolio.example/" }), true);
  for (const APP_ORIGIN of ["http://introfolio.example", "https://introfolio.example/path", "invalid"]) {
    assert.equal(allowedRequest(custom, { APP_ORIGIN }), false);
  }
});

test("the published submission alias works with and without Vercel system variables", () => {
  const host = "proofr-outreach-kappa.vercel.app";
  for (const env of [{ NODE_ENV: "production" }, { ...preview, VERCEL_ENV: "production" }]) {
    assert.equal(allowedRequest(req(host, undefined, "GET"), env), true);
    assert.equal(allowedRequest(req(host), env), true);
    assert.equal(allowedRequest(req(host, "https://other.example"), env), false);
    assert.equal(allowedRequest(req(host + ".example"), env), false);
  }
  assert.equal(allowedRequest(req(host), { ...preview, NODE_ENV: "production" }), false);
  assert.equal(allowedRequest(req(host), {}), false);
});

test("reject cross-origin writes, lookalike hosts, spoofed proxies and forms", () => {
  const host = preview.VERCEL_URL;
  for (const r of [
    req(host, "https://" + preview.VERCEL_BRANCH_URL), req(host, "null"),
    req(host, "http://" + host), req(host + ".example"), req("other.vercel.app"),
    req(host, undefined, "POST", "text/plain"), req(host, undefined, "PUT"),
    req("other.example", undefined, "GET"),
  ]) {
    r.headers.set("x-forwarded-host", host);
    assert.equal(allowedRequest(r, preview), false);
  }
  const missing = req(host);
  missing.headers.delete("origin");
  assert.equal(allowedRequest(missing, preview), false);
  assert.equal(allowedRequest(req(host, undefined, "GET"), preview), true);
});

test("encoded PDF fits the Vercel request limit and larger uploads fail early", async () => {
  const pdf = Buffer.alloc(pdfBytes).toString("base64");
  assert.ok(Buffer.byteLength(JSON.stringify({ action: "extract", pdf })) < 4_500_000);
  await assert.rejects(readPdf(pdf + "AA=="), /3 MB/);
});
