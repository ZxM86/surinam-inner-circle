// Reads the settings from environment variables, see .env.example.

import { isEmail } from "./fields.js";

// Applications go to one address: the mailbox that the organisers share. To send them to more
// addresses, raise this number and put them in MAIL_TO with commas in between. First read
// docs/administrators.md, because then nobody sees who is already handling an applicant.
const MOST_RECIPIENTS = 1;

// Returns the settings, or { problem } with what is wrong. The problem goes to the log, so it never
// repeats a value.
export function readSettings({ RESEND_API_KEY, MAIL_FROM, MAIL_TO }) {
  const apiKey = RESEND_API_KEY?.trim();
  const from = MAIL_FROM?.trim() ?? "";
  const to = (MAIL_TO ?? "").split(",").map((address) => address.trim()).filter(Boolean);
  const sender = from.match(/^[^<>"]*<([^<>]*)>$/)?.[1] ?? from;

  if (!apiKey) return { problem: "RESEND_API_KEY is missing" };
  if (!isEmail(sender)) return { problem: "MAIL_FROM is missing or isn't like: The Name <address@your-domain.com>, without quotes" };
  if (!to.length || !to.every(isEmail)) return { problem: "MAIL_TO is missing or isn't an email address" };
  if (to.length > MOST_RECIPIENTS) return { problem: `MAIL_TO has ${to.length} addresses, and applications go to ${MOST_RECIPIENTS}` };
  return { apiKey, from, to };
}
