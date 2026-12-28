// Hands one email to Resend, and tries again when that is safe and can help.
//
// The idempotency key is a fingerprint of the email itself. Resend remembers a key for 24 hours and
// answers a repeat with the first result, so the same email never goes out twice, and a corrected
// application is a different email with its own key. A changed email under an old key would be
// refused, and with a fingerprint that can't happen.

import { createHash } from "node:crypto";

// In milliseconds. "total" stays below maxDuration in vercel.json, and the page waits a bit longer
// than both, so the applicant always gets our own answer.
export const timing = { attempt: 8_000, total: 25_000, pause: 500 };

// Resend allows 10 requests a second and answers 429 above that. Waiting helps then, but not when
// the daily or monthly quota is used up.
const worthRetrying = (status, code) => status >= 500 || (status === 429 && !/quota/.test(code)) || code === "concurrent_idempotent_requests";

// Returns { id } when Resend accepted the email, or { failure } with a code for the log.
export async function sendEmail(email, { apiKey, label }) {
  const body = JSON.stringify(email);
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "User-Agent": "application-form", // Resend refuses requests without one
    "Idempotency-Key": `application/${label}/${createHash("sha256").update(body).digest("hex")}`,
  };
  const deadline = Date.now() + timing.total;

  for (let attempt = 1; ; attempt++) {
    let failure, wait = 0;
    try {
      const signal = AbortSignal.timeout(Math.min(timing.attempt, Math.max(1, deadline - Date.now())));
      const response = await fetch("https://api.resend.com/emails", { method: "POST", headers, body, signal });
      const result = await response.json().catch(() => ({}));
      if (response.ok) return { id: result?.id, attempts: attempt };
      // Only the code. The message can hold email addresses, and this ends up in a log.
      const code = typeof result?.name === "string" && /^\w{1,60}$/.test(result.name) ? result.name : "no_code";
      failure = `${response.status} ${code}`;
      if (!worthRetrying(response.status, code)) return { failure, attempts: attempt };
      wait = Number(response.headers.get("retry-after")) * 1000 || 0;
    } catch (error) {
      failure = error.name === "TimeoutError" ? "timeout" : "unreachable";
    }
    // Wait longer every time, and never equally long, so that applicants who were all refused in
    // the same second don't all come back in the same second.
    const pause = timing.pause * 2 ** (attempt - 1);
    wait = Math.max(wait, pause) + Math.random() * pause;
    if (Date.now() + wait >= deadline) return { failure, attempts: attempt };
    await new Promise((resume) => setTimeout(resume, wait));
  }
}
