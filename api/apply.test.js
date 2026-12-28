import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { POST } from "./apply.js";

const good = {
  name: "Test Applicant", age: "27", email: "test@example.com", phone: "+597 812 3456",
  why: "Meet partners", done: "Built <b>a shop</b>", bring: "Ten years in retail",
  source: "Instagram", inviter: "", via: "", detail: "", questions: "", language: "Dutch", terms: "yes", requestId: "abcd-1234-efgh",
};
const send = (body) => POST(new Request("http://localhost/api/apply", { method: "POST", body: JSON.stringify(body) }));
const realFetch = globalThis.fetch, realError = console.error;
let calls;

beforeEach(() => {
  calls = [];
  console.error = () => {};
  Object.assign(process.env, { RESEND_API_KEY: "test", MAIL_FROM: "Site <site@example.com>", MAIL_TO: "a@example.com, b@example.com" });
  globalThis.fetch = async (url, options) => { calls.push({ url, ...options, body: JSON.parse(options.body) }); return new Response("{}"); };
});
afterEach(() => { globalThis.fetch = realFetch; console.error = realError; });

test("a complete application goes to both organisers", async () => {
  assert.equal((await send(good)).status, 200);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].body.to, ["a@example.com", "b@example.com"]);
  assert.equal(calls[0].body.reply_to, "test@example.com");
  assert.equal(calls[0].headers["Idempotency-Key"], "application-abcd-1234-efgh");
  assert.match(calls[0].body.text, /wa\.me\/5978123456/);
  assert.match(calls[0].body.text, /t\.me\/\+5978123456/);
});
test("what people type is escaped in the email", async () => {
  await send(good);
  assert.ok(!calls[0].body.html.includes("<b>a shop"));
});
test("missing and wrong answers come back per field, and nothing is sent", async () => {
  const response = await send({ ...good, name: " ", email: "nope", phone: "8123456" });
  assert.equal(response.status, 422);
  assert.deepEqual(Object.keys((await response.json()).fields), ["name", "email", "phone"]);
  assert.equal(calls.length, 0);
});
test("an invited applicant has to say who invited them and where", async () => {
  const response = await send({ ...good, source: "Someone invited me" });
  assert.equal(response.status, 422);
  assert.deepEqual(Object.keys((await response.json()).fields), ["inviter", "via"]);
  assert.equal((await send({ ...good, source: "Someone invited me", inviter: "A Member", via: "TikTok" })).status, 200);
  assert.match(calls[0].body.text, /Invited by\nA Member/);
});
test("applicants have to be 18 or older", async () => {
  for (const age of ["17", "", "abc", "200"]) assert.equal((await send({ ...good, age })).status, 422);
  assert.equal((await send({ ...good, age: "18" })).status, 200);
});
test("nothing is sent without agreeing to the terms", async () => {
  assert.equal((await send({ ...good, terms: "" })).status, 422);
  assert.equal(calls.length, 0);
});
test("bots get a normal answer, and nothing is sent", async () => {
  assert.equal((await send({ ...good, company_site: "x" })).status, 200);
  assert.equal(calls.length, 0);
});
test("without settings, or when Resend refuses, the applicant hears that it failed", async () => {
  delete process.env.RESEND_API_KEY;
  assert.equal((await send(good)).status, 503);
  process.env.RESEND_API_KEY = "test";
  globalThis.fetch = async () => new Response("no", { status: 403 });
  assert.equal((await send(good)).status, 502);
});
test("a body that isn't JSON is refused", async () => {
  assert.equal((await POST(new Request("http://localhost/", { method: "POST", body: "x" }))).status, 400);
});
