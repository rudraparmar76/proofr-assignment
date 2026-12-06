import { openCatalog, openRuntime } from "../../../src/server/storage.ts";
import {
  BoardError,
  ownWords,
  readBoard,
  updateBoard,
} from "../../../src/server/board.js";
import { compose, draftPreview, model } from "../../../src/server/groq.js";
import { dispatch, mailConfig, sendTest } from "../../../src/server/mail.js";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { currentAccount } from "../../current-account.js";
import { allowedRequest } from "../../../src/server/local-request.js";
import {
  confirmProfile,
  deletePersonal,
  personalId,
} from "../../../src/server/profile.js";
import { extractFacts, readPdf } from "../../../src/server/intake.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

async function handle(request) {
  if (!allowedRequest(request)) {
    return reply(
      { error: "Open the application on localhost to use this board." },
      403,
    );
  }
  let catalog, db;
  try {
    const account = await currentAccount();
    if (!account) return reply({ error: "Log in to open your board." }, 401);
    if (
      request.method === "POST" &&
      request.headers.get("x-workspace") !== account.id
    )
      return reply({ error: "Your account changed. Reopen the board." }, 401);
    catalog = openCatalog();
    db = openRuntime(account.directory);
    const config = mailConfig();
    const profileId = personalId;
    if (request.method === "GET") {
      const downloadId = new URL(request.url).searchParams.get("download");
      if (downloadId) {
        const row = db
          .prepare(
            `SELECT d.message_id,a.company_id FROM delivery d JOIN application a ON a.id=d.application_id
          WHERE d.id=? AND a.profile_id=? AND d.status='captured'`,
          )
          .get(downloadId, profileId);
        if (!row || !/^<[a-f0-9-]{36}@proofr\.local>$/.test(row.message_id))
          throw new BoardError("Saved .eml draft not found.");
        const eml = await readFile(
          join(account.directory, "mail", row.message_id.slice(1, -1) + ".eml"),
        );
        const safeName =
          String(row.company_id || "outreach").replace(/[^a-z0-9_-]+/gi, "-") +
          "-draft.eml";
        return new Response(eml, {
          status: 200,
          headers: {
            "Content-Type": "message/rfc822; charset=utf-8",
            "Content-Disposition": `attachment; filename="${safeName}"`,
            "Cache-Control": "no-store",
          },
        });
      }
    }
    let selected;
    if (request.method === "POST") {
      const input = await request.json();
      if (!input || typeof input !== "object")
        throw new BoardError("Invalid action.");
      if (input.action === "extract")
        return reply({
          facts: input.pdf
            ? await readPdf(input.pdf)
            : extractFacts(input.text),
        });
      if (input.action === "confirm") confirmProfile(db, profileId, input);
      else if (
        input.action === "delete" &&
        profileId === personalId &&
        input.confirmed === true
      ) {
        deletePersonal(db, account.directory);
      } else if (input.action === "compose")
        await compose(db, catalog, input, profileId);
      else if (input.action === "send")
        await sendTest(
          db,
          catalog,
          input,
          config,
          (options, message) =>
            dispatch(options, message, join(account.directory, "mail")),
          profileId,
        );
      else selected = updateBoard(db, catalog, input, profileId);
    }
    if (!db.prepare("SELECT 1 FROM profile WHERE id=?").get(personalId))
      return reply({
        profile: null,
        hasPersonal: false,
        cards: [],
        projects: [],
      });
    const board = readBoard(db, catalog, profileId);
    for (const card of board.cards) {
      card.aiPreview = draftPreview(card, board.profile);
      card.candidateWritten = ownWords(card.match);
    }
    return reply({
      ...board,
      ai: { configured: !!process.env.GROQ_API_KEY?.trim(), model },
      mail: { mode: config.mode, recipient: config.recipient },
      selected,
    });
  } catch (err) {
    if (err instanceof SyntaxError || err instanceof BoardError)
      return reply({ error: err.message }, 400);
    console.error("Board request failed:", err.name, err.code ?? "");
    return reply({ error: "Could not open or update the local board." }, 500);
  } finally {
    db?.close();
    catalog?.close();
  }
}
export const GET = handle;
export const POST = handle;
