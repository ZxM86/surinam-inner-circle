// Shared by the tests. No test ever reaches the real Resend: fakeResend() takes the place of fetch.
import { POST } from "../api/apply.js";
import { timing } from "../lib/resend.js";

// The same steps as in production, only much faster.
Object.assign(timing, { attempt: 60, total: 900, pause: 4 });
// Far away from Paramaribo, so that a time in the wrong zone can't look right by accident.
process.env.TZ = "Asia/Tokyo";

// A complete application, exactly as the page sends it.
export const good = {
  name: "Test Applicant", age: "27", email: "test@example.com", phone: "+597 812 3456",
  linkedin: "", instagram: "", facebook: "", tiktok: "", snapchat: "", x: "", youtube: "", website: "",
  why: "Meet partners", done: "Built <b>a shop</b>", bring: "Ten years in retail",
  source: "Instagram", inviter: "", via: "", detail: "", questions: "", leave_empty: "", terms: "yes", consent: "yes",
  language: "Dutch", requestId: "abcd-1234-efgh",
};
export const proposed = { ...good, source: "A member proposed me", inviter: "A Member", via: "TikTok" };

export function configure(settings) {
  Object.assign(process.env, { RESEND_API_KEY: "re_test", MAIL_FROM: "The Suriname Inner Circle <apply@example.com>", MAIL_TO: "admin@example.com", ...settings });
}

// Every call is a different visitor, unless the test gives an address.
let visitors = 0;
export const newVisitor = () => `10.${visitors >> 16 & 255}.${visitors >> 8 & 255}.${visitors++ & 255}`;
export function request(body, changes = {}) {
  const headers = new Headers({ "content-type": "application/json", host: "circle.example", origin: "https://circle.example", "sec-fetch-site": "same-origin", "cf-connecting-ip": newVisitor() });
  for (const [name, value] of Object.entries(changes)) headers.set(name, value);
  return new Request("https://circle.example/api/apply", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
}
export const send = (body, headers) => POST(request(body, headers));

// Collects what the code logs, so a test can check it and the output stays readable.
export function captureLogs() {
  const lines = [];
  for (const level of ["info", "warn", "error"]) console[level] = (...parts) => { lines.push(parts.join(" ")); };
  return lines;
}

// Stands in for Resend and follows its documented rules:
//   the same key and content again gives the first answer, without a second email
//   the same key with other content is refused with 409, and so is a repeat while the first is busy
//   more than "limit" requests per "window" are refused with 429
// "next" sets what happens to the coming requests, one by one:
//   { status, name }  an error           "drop"  the connection fails
//   "hang"            no answer at all   "lost"  the email is accepted, but the answer never comes
export function fakeResend({ limit = Infinity, window = 40, delay = 0, next = [] } = {}) {
  const emails = [], requests = [], keys = new Map();
  let recent = [];
  const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers });
  const refuse = (status, name, headers) => json(status, { statusCode: status, name, message: "Not allowed for private-address@example.com" }, headers);

  globalThis.fetch = async (url, { headers, body, signal }) => {
    const never = () => new Promise((_, fail) => {
      const open = setInterval(() => {}, 1000); // keeps Node running, like a real connection does
      signal.addEventListener("abort", () => { clearInterval(open); fail(signal.reason); });
    });
    const key = headers["Idempotency-Key"], email = JSON.parse(body), plan = next.shift();
    requests.push({ url, headers, email });

    recent = recent.filter((time) => time > Date.now() - window);
    if (recent.length >= limit) return refuse(429, "rate_limit_exceeded", { "retry-after": String(window / 1000) });
    recent.push(Date.now());

    if (plan === "drop") throw new TypeError("fetch failed");
    if (plan === "hang") return never();
    if (plan?.status) return refuse(plan.status, plan.name);

    const known = keys.get(key);
    if (known) {
      if (known.body !== body) return refuse(409, "invalid_idempotent_request");
      return known.busy ? refuse(409, "concurrent_idempotent_requests") : json(200, { id: known.id });
    }
    const entry = { body, busy: true, id: `email-${keys.size + 1}` };
    keys.set(key, entry);
    if (delay) await new Promise((done) => setTimeout(done, delay));
    entry.busy = false;
    emails.push(email);
    return plan === "lost" ? never() : json(200, { id: entry.id });
  };
  return { emails, requests };
}
