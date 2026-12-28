// Handing the email to Resend: when to try again, and never twice the same email.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sendEmail, timing } from "../lib/resend.js";
import { fakeResend } from "./helpers.js";

const mail = { from: "a@example.com", to: ["b@example.com"], subject: "Hello", text: "Hi" };
const deliver = (email = mail) => sendEmail(email, { apiKey: "re_secret", label: "SIC-TEST-0001" });

test("one request, with the key and a fingerprint of the email", async () => {
  const { emails, requests } = fakeResend();
  assert.deepEqual(await deliver(), { id: "email-1", attempts: 1 });
  assert.deepEqual(emails, [mail]);
  assert.equal(requests[0].url, "https://api.resend.com/emails");
  assert.equal(requests[0].headers.Authorization, "Bearer re_secret");
  assert.ok(requests[0].headers["User-Agent"]);
  assert.match(requests[0].headers["Idempotency-Key"], /^application\/SIC-TEST-0001\/[0-9a-f]{64}$/);
});

test("the same email has the same key, and any change gives another", async () => {
  const { emails, requests } = fakeResend();
  await deliver(); await deliver(); await deliver({ ...mail, text: "Hi!" });
  const keys = requests.map(({ headers }) => headers["Idempotency-Key"]);
  assert.equal(keys[0], keys[1]);
  assert.notEqual(keys[1], keys[2]);
  assert.equal(emails.length, 2);
});

for (const [name, problem] of Object.entries({
  "too many requests": { status: 429, name: "rate_limit_exceeded" },
  "an error at Resend": { status: 500, name: "application_error" },
  "maintenance at Resend": { status: 503, name: "service_unavailable" },
  "a connection that fails": "drop",
  "no answer in time": "hang",
})) {
  test(`${name}: tries again with the same key`, async () => {
    const { emails, requests } = fakeResend({ next: [problem, problem] });
    assert.deepEqual(await deliver(), { id: "email-1", attempts: 3 });
    assert.equal(emails.length, 1);
    assert.equal(new Set(requests.map(({ headers }) => headers["Idempotency-Key"])).size, 1);
  });
}

test("accepted, but the answer got lost: trying again doesn't send a second email", async () => {
  const { emails, requests } = fakeResend({ next: ["lost"] });
  assert.equal((await deliver()).id, "email-1");
  assert.equal(requests.length, 2);
  assert.equal(emails.length, 1);
});

for (const [status, name] of [[400, "validation_error"], [401, "missing_api_key"], [403, "validation_error"], [422, "missing_required_field"], [409, "invalid_idempotent_request"], [429, "daily_quota_exceeded"], [429, "monthly_quota_exceeded"]]) {
  test(`${status} ${name}: trying again can't help, so it stops at once`, async () => {
    const { emails, requests } = fakeResend({ next: [{ status, name }] });
    assert.deepEqual(await deliver(), { failure: `${status} ${name}`, attempts: 1 });
    assert.equal(requests.length, 1);
    assert.equal(emails.length, 0);
  });
}

test("it gives up in time, so the applicant gets an answer", async () => {
  fakeResend({ next: Array(50).fill("hang") });
  const started = Date.now(), { failure, attempts } = await deliver();
  assert.equal(failure, "timeout");
  assert.ok(attempts > 1);
  assert.ok(Date.now() - started < timing.total + 100);
});

test("a long wait that Resend asks for isn't started", async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response("{}", { status: 429, headers: { "retry-after": "3600" } }); };
  assert.equal((await deliver()).failure, "429 no_code");
  assert.equal(calls, 1);
});

test("an answer that isn't JSON is handled", async () => {
  globalThis.fetch = async () => new Response("<html>Bad gateway</html>", { status: 403 });
  assert.equal((await deliver()).failure, "403 no_code");
  globalThis.fetch = async () => new Response(JSON.stringify({ name: "someone@example.com said no" }), { status: 422 });
  assert.equal((await deliver()).failure, "422 no_code"); // only a plain code may reach the log
});
