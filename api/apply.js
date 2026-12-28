// Receives an application from the form, checks it and emails it to the organisers' mailbox.
// How it works and why: docs/backend.md. Settings: .env.example.
//
// Answers with JSON. site/main.js turns it into a message in the applicant's language.
//   200  { ok, reference }: Resend accepted the email
//   400  not a JSON object      403  sent from another website     413  too large
//   415  not sent as JSON       422  "fields" has a problem per field
//   429  too many from one address
//   500  a mistake in this code 502  Resend refused or didn't answer   503  settings missing or wrong
//
// GitHub Pages can't run this file. Vercel does so by itself because it is in /api. Vercel gives
// every file in /api its own public address, so the parts live in /lib and the tests in /tests.

import { randomUUID } from "node:crypto";
import { compose, referenceFor } from "../lib/email.js";
import { validate } from "../lib/fields.js";
import { createLimiter } from "../lib/limit.js";
import { sendEmail } from "../lib/resend.js";
import { readSettings } from "../lib/settings.js";

const MINUTE = 60_000;
const MAX_BYTES = 50_000; // the longest application the form allows is about 37,000

// Phones on one mobile network often share an address, and so do people in one room. So this leaves
// space for a group that applies together.
const timeToWait = createLimiter({ max: 20, window: 10 * MINUTE });

const answer = (status, body, headers) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
});

// One line per event. Never put anything here that an applicant typed, or an address.
const log = (level, event, details) => console[level](JSON.stringify({ event, ...details }));

export async function POST(request) {
  try {
    return await receive(request);
  } catch (error) {
    log("error", "unexpected_error", { type: error?.name });
    return answer(500, { error: "unexpected" });
  }
}

async function receive(request) {
  if (isFromAnotherSite(request)) return answer(403, { error: "other_site" });
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get("content-type") ?? "")) return answer(415, { error: "not_json" });

  const text = await readText(request, MAX_BYTES);
  if (text === null) return answer(413, { error: "too_large" });
  const body = parseObject(text);
  if (!body) return answer(400, { error: "bad_request" });

  const known = typeof body.requestId === "string" && /^[\w-]{8,64}$/.test(body.requestId);
  const reference = referenceFor(known ? body.requestId : randomUUID());

  // Bots fill in the hidden field. They get a normal answer, and no email goes out.
  if (body.leave_empty) {
    log("info", "spam_trap");
    return answer(200, { ok: true, reference });
  }

  const { values, errors } = validate(body);
  if (Object.keys(errors).length) return answer(422, { error: "invalid", fields: errors });

  const { problem, apiKey, from, to } = readSettings(process.env);
  if (problem) {
    log("error", "not_configured", { problem });
    return answer(503, { error: "not_configured" });
  }

  const wait = timeToWait(visitor(request));
  if (wait) {
    log("warn", "too_many");
    return answer(429, { error: "too_many" }, { "Retry-After": String(Math.ceil(wait / 1000)) });
  }

  const email = { from, to, reply_to: values.email, ...compose(values, { reference, submittedAt: firstAttempt(body.submittedAt) }) };
  const { id, failure, attempts } = await sendEmail(email, { apiKey, label: reference });
  if (failure) {
    log("error", "not_sent", { reference, failure, attempts });
    return answer(502, { error: "not_sent" });
  }
  log("info", "sent", { reference, id, attempts });
  return answer(200, { ok: true, reference });
}

// Browsers say which site a request comes from. Without this check, any website could make its
// visitors send applications. It doesn't stop a script, because a script can say what it likes.
function isFromAnotherSite(request) {
  const site = request.headers.get("sec-fetch-site"), origin = request.headers.get("origin");
  if (site) return site !== "same-origin";
  return origin !== null && origin.replace(/^https?:\/\//, "") !== request.headers.get("host");
}

// Reads the body, but never more than the limit. The content-length header can be missing or wrong.
async function readText(request, limit) {
  if (Number(request.headers.get("content-length")) > limit) return null;
  const decoder = new TextDecoder();
  let size = 0, text = "";
  for await (const chunk of request.body ?? []) {
    size += chunk.length;
    if (size > limit) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

function parseObject(text) {
  try {
    const body = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

// Vercel writes this header itself, so visitors can't choose their address. With IPv6 one
// connection has countless addresses, and only the first four groups stay the same.
function visitor(request) {
  const address = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim().toLowerCase();
  if (!address.includes(":") || address.includes(".")) return address;
  const groups = address.split("::")[0].split(":"); // "::" stands for zeros that were left out
  return [...groups, "0", "0", "0"].slice(0, 4).join(":");
}

// The time in the email. The page sends when these exact answers were first sent, so that a retry
// gives exactly the same email. It comes from the applicant's clock, so it only counts when it's
// close to ours.
function firstAttempt(claimed) {
  const now = Date.now(), time = typeof claimed === "string" ? Date.parse(claimed) : NaN;
  return new Date(time > now - 60 * MINUTE && time < now + 5 * MINUTE ? time : now);
}
