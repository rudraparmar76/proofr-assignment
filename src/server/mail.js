import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import nodemailer from "nodemailer";
import { BoardError, cardDetails, digest } from "./board.js";

export function mailConfig() {
  return { mode: "capture", recipient: "self-test@example.invalid" };
}

export async function dispatch(
  config,
  message,
  directory = join(process.env.PROOFR_RUNTIME_DIR || ".runtime", "mail"),
) {
  const result = await nodemailer
    .createTransport({ streamTransport: true, buffer: true })
    .sendMail(message);
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, message.messageId.slice(1, -1) + ".eml"),
    result.message,
    { flag: "wx", mode: 0o600 },
  );
}

export async function sendTest(
  db,
  catalog,
  input,
  config,
  deliver = dispatch,
  profileId,
) {
  if (
    Object.keys(input).some(
      (k) =>
        !["action", "id", "revision", "evidence", "attemptKey"].includes(k),
    ) ||
    typeof input.attemptKey !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(input.attemptKey)
  ) {
    throw new BoardError(
      "Self-test requests accept only the reviewed card and attempt key.",
    );
  }
  const card = cardDetails(db, catalog, input.id, profileId);
  if (
    !card.body ||
    card.stale ||
    card.revision !== input.revision ||
    input.evidence !== card.evidence ||
    !card.match.eligible
  )
    throw new BoardError(
      "Review the latest card evidence and saved draft before sending.",
    );
  const hash = digest(card.subject, card.body, card.evidence);
  const key = input.attemptKey;
  const prior = db.prepare("SELECT * FROM delivery WHERE id=?").get(key);
  if (
    prior &&
    (prior.application_id !== card.id ||
      prior.draft_hash !== hash ||
      prior.mode !== config.mode)
  )
    throw new BoardError("This attempt key belongs to another review.");
  if (
    db
      .prepare(
        "SELECT 1 FROM delivery WHERE application_id=? AND mode=? AND status='unknown' AND draft_hash<>?",
      )
      .get(card.id, config.mode, hash)
  ) {
    throw new BoardError(
      "Reconcile the earlier unknown delivery before testing a revised draft.",
    );
  }
  const recipient = config.recipient;
  const messageId = `<${randomUUID()}@proofr.local>`;
  const inserted = db
    .prepare(
      `INSERT INTO delivery(id,application_id,draft_hash,mode,recipient,intended_founder,message_id,status)
    VALUES (?,?,?,?,?,?,?,'unknown') ON CONFLICT DO NOTHING`,
    )
    .run(
      key,
      card.id,
      hash,
      config.mode,
      recipient,
      card.match.founder,
      messageId,
    );
  if (!inserted.changes) return;
  const message = {
    from: recipient,
    to: recipient,
    envelope: { from: recipient, to: [recipient] },
    subject: "[Introfolio self-test] " + card.subject,
    text: card.body,
    messageId,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
  let status;
  try {
    await deliver(config, message);
    status = config.mode === "capture" ? "captured" : "sent";
  } catch (error) {
    // A transport timeout can follow acceptance. A duplicate dispatch would be unsafe.
    status =
      error.responseCode >= 400 ||
      ["EAUTH", "EDNS", "ECONNREFUSED"].includes(error.code)
        ? "failed"
        : "unknown";
  }
  db.prepare("UPDATE delivery SET status=? WHERE id=?").run(status, key);
}
