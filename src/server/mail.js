import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import { BoardError, cardDetails, digest } from "./board.js";

export function mailConfig() {
  return { mode: "capture", recipient: "self-test@example.invalid" };
}

export async function dispatch(_config, message) {
  const result = await nodemailer
    .createTransport({ streamTransport: true, buffer: true })
    .sendMail(message);
  return result.message.toString("utf8");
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
  const card = await cardDetails(db, catalog, input.id, profileId);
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
  const { data: prior } = await db.sb
    .from("delivery")
    .select("*")
    .eq("id", key)
    .maybeSingle();

  if (
    prior &&
    (prior.application_id !== card.id ||
      prior.draft_hash !== hash ||
      prior.mode !== config.mode)
  )
    throw new BoardError("This attempt key belongs to another review.");
  if (prior) return;

  const { data: pending } = await db.sb
    .from("delivery")
    .select("id")
    .eq("application_id", card.id)
    .eq("mode", config.mode)
    .eq("status", "unknown")
    .neq("draft_hash", hash)
    .limit(1);
  if (pending?.length) {
    throw new BoardError(
      "Reconcile the earlier unknown delivery before testing a revised draft.",
    );
  }

  const recipient = config.recipient;
  const messageId = `<${randomUUID()}@proofr.local>`;
  const { error: insErr } = await db.sb.from("delivery").insert({
    id: key,
    application_id: card.id,
    draft_hash: hash,
    mode: config.mode,
    recipient,
    intended_founder: card.match.founder,
    message_id: messageId,
    status: "unknown",
  });
  if (insErr) {
    if (insErr.code === "23505") return;
    throw new BoardError(insErr.message);
  }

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
  let emlContent = null;
  try {
    const out = await deliver(config, message);
    emlContent = typeof out === "string" ? out : null;
    status = config.mode === "capture" ? "captured" : "sent";
  } catch (error) {
    status =
      error.responseCode >= 400 ||
      ["EAUTH", "EDNS", "ECONNREFUSED"].includes(error.code)
        ? "failed"
        : "unknown";
  }
  await db.sb
    .from("delivery")
    .update({ status, eml_content: emlContent })
    .eq("id", key);
}
