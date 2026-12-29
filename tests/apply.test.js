// The form's function as a whole: a request goes in, an answer and an email come out.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import * as api from "../api/apply.js";
import { FIELDS } from "../lib/fields.js";
import worker from "../worker.js";
import { captureLogs, configure, fakeResend, good, proposed, newVisitor, send } from "./helpers.js";

let logs, resend;
beforeEach(() => { configure(); logs = captureLogs(); resend = fakeResend(); });
const status = async (...parts) => (await send(...parts)).status;

/* ---------- One application ---------- */

test("a complete application goes to the one administrator, who can reply to the applicant", async () => {
  const response = await send(good);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const { ok, reference } = await response.json();
  assert.equal(ok, true);
  assert.match(reference, /^SIC-\w{4}-\w{4}$/);

  const [email] = resend.emails;
  assert.equal(resend.emails.length, 1);
  assert.deepEqual(email.to, ["admin@example.com"]);
  assert.equal(email.from, "The Suriname Inner Circle <apply@example.com>");
  assert.equal(email.reply_to, "test@example.com");
  assert.equal(email.subject, `New application: Test Applicant (${reference})`);
  assert.match(email.text, /https:\/\/wa\.me\/5978123456\n/);
  assert.ok(!email.html.includes("<b>a shop"));
});
test("a proposed applicant names the member and where they are in touch", async () => {
  await send(proposed);
  assert.match(resend.emails[0].text, /Proposed by: A Member\nIn touch through: TikTok/);
});
test("missing and wrong answers come back per field, and nothing is sent", async () => {
  const response = await send({ ...good, name: " ", email: "nope", phone: "8123456", terms: "no" });
  assert.equal(response.status, 422);
  assert.deepEqual(Object.keys((await response.json()).fields), ["name", "email", "phone", "terms"]);
  assert.equal(resend.requests.length, 0);
});
test("the time comes from the first attempt when that's believable, and else from the server", async () => {
  const at = (offset) => new Date(Date.now() + offset * 60_000).toISOString();
  const minutesAgo = async (submittedAt) => {
    resend = fakeResend();
    await send({ ...good, submittedAt });
    const [, day, time] = resend.emails[0].text.match(/Submitted (.+), (\d\d:\d\d) \(Paramaribo time\)/);
    return Math.round((Date.now() - new Date(`${day} ${time} GMT-0300`)) / 60_000);
  };
  assert.ok(Math.abs(await minutesAgo(at(-30)) - 30) <= 1);
  assert.ok(await minutesAgo(at(3)) <= -2);
  for (const other of [at(-90), at(60), "yesterday", "", undefined, 0, {}]) assert.ok(await minutesAgo(other) <= 1, String(other));
});

/* ---------- Requests that aren't an application ---------- */

test("an address that the visitor made up doesn't get around the limit", async () => {
  const address = newVisitor(), statuses = [];
  for (let i = 1; i <= 21; i++) statuses.push(await status(good, { "cf-connecting-ip": address, "x-forwarded-for": `198.51.100.${i}` }));
  assert.deepEqual([statuses.filter((code) => code === 200).length, statuses.at(-1)], [20, 429]);
});

test("only POST exists, and worker.js answers the rest", async () => {
  assert.deepEqual(Object.keys(api), ["POST"]);
  const ask = async (path, method) => (await worker.fetch(new Request(`https://circle.example${path}`, { method }))).status;
  assert.deepEqual([await ask("/api/apply", "GET"), await ask("/api/apply", "DELETE"), await ask("/api/other", "POST"), await ask("/api/apply", "POST")], [405, 405, 404, 415]);
});
test("a body that isn't a JSON object is refused", async () => {
  for (const body of ["x", "", "{", "null", "[]", "1", '"text"', '{"name":']) assert.equal(await status(body), 400, body);
  assert.equal(resend.requests.length, 0);
});
test("anything that isn't sent as JSON is refused", async () => {
  for (const type of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x", "application/jsonp", ""]) {
    assert.equal(await status(good, { "content-type": type }), 415, type);
  }
  assert.equal(await status(good, { "content-type": "Application/JSON; charset=utf-8" }), 200);
});
test("a body that is too large is refused, also when it lies about its size", async () => {
  assert.equal(await status({ ...good, why: "x".repeat(60_000) }), 413);
  assert.equal(await status(good, { "content-length": "60000" }), 413);

  let pulled = 0;
  const endless = new ReadableStream({ pull(controller) { pulled++; controller.enqueue(new Uint8Array(10_000).fill(97)); } });
  const headers = { "content-type": "application/json", "content-length": "10" };
  const response = await api.POST(new Request("https://circle.example/api/apply", { method: "POST", body: endless, duplex: "half", headers }));
  assert.equal(response.status, 413);
  assert.ok(pulled < 10, `read ${pulled} parts`);
});
test("the longest application that the form allows still fits", async () => {
  const longest = { ...proposed, questions: "x" };
  for (const [key, { max, lines }] of Object.entries(FIELDS)) if (lines || key === "name" || key === "inviter") longest[key] = "\u0905".repeat(max - 2) + (lines ? "\n" : " ") + "\u0905";
  assert.equal(await status({ ...longest, submittedAt: new Date().toISOString() }), 200);
});
test("other websites can't send applications through their visitors", async () => {
  const from = (site, origin) => status(good, { "sec-fetch-site": site, origin });
  assert.equal(await from("cross-site", "https://evil.example"), 403);
  assert.equal(await from("same-site", "https://other.circle.example"), 403);
  assert.equal(await from("none", ""), 403);
  // Browsers without sec-fetch-site still send origin.
  assert.equal(await from("", "https://evil.example"), 403);
  assert.equal(await from("", "https://circle.example.evil.example"), 403);
  assert.equal(await from("", "null"), 403);
  assert.equal(resend.requests.length, 0);
  assert.equal(await from("", "https://circle.example"), 200);
});

/* ---------- Spam ---------- */

test("bots that fill in the hidden field get a normal answer, and nothing is sent", async () => {
  const response = await send({ ...good, leave_empty: "https://spam.example" });
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(await response.json()), Object.keys(await (await send(good)).json()));
  assert.equal(resend.requests.length, 1); // only the second one
});
test("one address can send 20 applications in ten minutes, and other visitors don't notice", async () => {
  const address = newVisitor(), from = (body = good) => send(body, { "cf-connecting-ip": address });
  for (let i = 0; i < 30; i++) assert.equal((await from({ ...good, email: "nope" })).status, 422); // mistakes don't count
  for (let i = 0; i < 20; i++) assert.equal((await from({ ...good, why: `Reason ${i}` })).status, 200);
  const refused = await from();
  assert.equal(refused.status, 429);
  assert.ok(refused.headers.get("retry-after") > 500 && refused.headers.get("retry-after") <= 600);
  assert.equal(resend.emails.length, 20);
  assert.equal(await status(good), 200);
});
test("one connection doesn't get more room by changing its IPv6 address", async () => {
  // The second one is written with "::" early on: its first half is 2001:db8:0:0.
  for (const address of [(i) => `2001:db8:77:1:${i}::1`, (i) => `2001:DB8::${i}:2:3:4`]) {
    const statuses = [];
    for (let i = 1; i <= 21; i++) statuses.push(await status(good, { "cf-connecting-ip": address(i) }));
    assert.deepEqual([statuses.slice(0, 20).every((s) => s === 200), statuses[20]], [true, 429]);
  }
  assert.equal(await status(good, { "cf-connecting-ip": "2001:db8:77:2::1" }), 200);
  // IPv4 written as IPv6: these are 21 different connections.
  for (let i = 1; i <= 21; i++) assert.equal(await status(good, { "cf-connecting-ip": `::ffff:203.0.113.${i}` }), 200);
});

/* ---------- Sending twice ---------- */

const now = () => new Date().toISOString();
test("the same application twice at the same moment gives one email", async () => {
  resend = fakeResend({ delay: 20 });
  const body = { ...good, submittedAt: now() };
  const answers = await Promise.all([send(body), send(body), send(body)]);
  assert.deepEqual(answers.map((response) => response.status), [200, 200, 200]);
  assert.equal(new Set(await Promise.all(answers.map(async (response) => (await response.json()).reference))).size, 1);
  assert.equal(resend.emails.length, 1);
});
test("sending again after the answer got lost gives one email", async () => {
  resend = fakeResend({ next: Array(40).fill("lost") });
  const body = { ...good, submittedAt: now() };
  assert.equal(await status(body), 200); // accepted by the first try, confirmed by the second
  assert.equal(await status(body), 200);
  assert.equal(resend.emails.length, 1);
});
test("a corrected application goes out as a new email with the same reference", async () => {
  resend = fakeResend({ next: [{ status: 403, name: "validation_error" }] });
  assert.equal(await status({ ...good, submittedAt: now() }), 502);
  assert.equal(await status({ ...good, why: "A better reason", submittedAt: now() }), 200);
  assert.equal(await status({ ...good, why: "The best reason", submittedAt: now() }), 200);
  assert.deepEqual(resend.emails.map(({ text }) => text.match(/(A better|The best) reason/)?.[0]), ["A better reason", "The best reason"]);
  assert.equal(resend.emails[0].subject, resend.emails[1].subject);
});
test("without a usable id every application still gets its own reference", async () => {
  const unusable = [undefined, "", "short", "x".repeat(65), "has spaces in it", ["abcd-1234-efgh"], 12345678];
  for (const requestId of [...unusable, ...unusable]) assert.equal(await status({ ...good, requestId }), 200);
  assert.equal(new Set(resend.emails.map(({ subject }) => subject)).size, 14);
});

/* ---------- Many applicants at once ---------- */

test("60 people at the same moment: every application arrives once, whole and unmixed", async () => {
  resend = fakeResend({ limit: 10, delay: 3 }); // above 10 at a time Resend refuses, like the real one
  const people = Array.from({ length: 60 }, (_, i) => ({
    ...proposed, name: `Person p${i}p`, email: `person${i}@example.com`, phone: `+59781${String(10_000 + i)}`,
    why: `why w${i}w`, done: `done d${i}d`, bring: `bring b${i}b`, inviter: `Member m${i}m`, language: i % 2 ? "Dutch" : "English",
    requestId: `request-${i}-abcdef`, submittedAt: now(),
  }));
  const answers = await Promise.all(people.map(async (person) => {
    const response = await send(person);
    return { status: response.status, ...await response.json() };
  }));
  assert.ok(answers.every(({ status }) => status === 200), JSON.stringify(answers.filter(({ status }) => status !== 200)));
  assert.ok(resend.requests.length > 60, "the limit was never reached, so this test proves nothing");
  assert.equal(resend.emails.length, 60);
  assert.equal(new Set(answers.map(({ reference }) => reference)).size, 60);

  people.forEach((person, i) => {
    const email = resend.emails.find(({ reply_to }) => reply_to === person.email);
    for (const part of [person.name, person.phone, person.why, person.done, person.bring, person.inviter, person.language, answers[i].reference]) assert.ok(email.text.includes(part), part);
    for (const letter of "pwdbm") assert.deepEqual([...new Set(email.text.match(new RegExp(`${letter}\\d+${letter}`, "g")))], [`${letter}${i}${letter}`]);
  });
});

/* ---------- When something is broken ---------- */

test("when Resend refuses or doesn't answer, the applicant hears that it failed, without details", async () => {
  for (const plan of [{ status: 403, name: "validation_error" }, { status: 429, name: "daily_quota_exceeded" }, "hang", "drop", { status: 500, name: "application_error" }]) {
    resend = fakeResend({ next: Array(60).fill(plan) });
    const response = await send(good);
    assert.equal(response.status, 502);
    assert.deepEqual(await response.json(), { error: "not_sent" });
    assert.equal(resend.emails.length, 0);
  }
  assert.ok(logs.some((line) => line.includes("daily_quota_exceeded"))); // the reason is in the log
});
test("missing or wrong settings: nothing is sent, and the log says which one without repeating it", async () => {
  const cases = [
    [{ RESEND_API_KEY: "" }, "RESEND_API_KEY"], [{ RESEND_API_KEY: "  " }, "RESEND_API_KEY"], [{ MAIL_FROM: "" }, "MAIL_FROM"], [{ MAIL_TO: "" }, "MAIL_TO"], [{ MAIL_TO: " , " }, "MAIL_TO"],
    [{ MAIL_FROM: '"Quoted <apply@example.com>"' }, "MAIL_FROM"], [{ MAIL_FROM: "The Suriname Inner Circle" }, "MAIL_FROM"], [{ MAIL_TO: "not an address" }, "MAIL_TO"],
    [{ MAIL_TO: "first@private.example, second@private.example" }, "MAIL_TO has 2 addresses"],
  ];
  for (const [settings, expected] of cases) {
    configure(settings); logs.length = 0;
    const response = await send(good);
    assert.equal(response.status, 503, JSON.stringify(settings));
    assert.deepEqual(await response.json(), { error: "not_configured" });
    assert.ok(logs[0].includes(expected), logs[0]);
    assert.doesNotMatch(logs.join(), /private\.example/);
  }
  delete process.env.MAIL_TO;
  assert.equal(await status(good), 503);
  assert.equal(resend.requests.length, 0);
  configure({ MAIL_FROM: "apply@example.com", MAIL_TO: " admin@example.com " });
  assert.equal(await status(good), 200);
});
test("a mistake in the code gives a plain 500, without details", async () => {
  const broken = new Request("https://circle.example/api/apply", { method: "POST", body: "{}", headers: { "content-type": "application/json" } });
  Object.defineProperty(broken, "body", { get() { throw new Error("secret detail"); } });
  const response = await api.POST(broken);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: "unexpected" });
  assert.doesNotMatch(logs.join(), /secret detail/);
});
test("the log never holds anything personal, whatever happens", async () => {
  const address = "203.0.113.77", person = { ...proposed, name: "Zanzibar Quux", email: "zanzibar@quux.example", phone: "+597 899 9999", why: "whywhy", inviter: "Invisible Friend" };
  const run = (body, headers) => send(body, { "cf-connecting-ip": address, ...headers });
  await run(person);
  await run({ ...person, leave_empty: "spamspam" });
  await run({ ...person, email: "zanzibar" });
  await run(person, { "sec-fetch-site": "cross-site" });
  for (const plan of [{ status: 403, name: "validation_error" }, { status: 422, name: "zanzibar@quux.example" }, "drop", "hang"]) { fakeResend({ next: Array(60).fill(plan) }); await run(person); }
  fakeResend();
  for (let i = 0; i < 20; i++) await run({ ...person, why: `whywhy ${i}` });
  configure({ MAIL_TO: "nonsense" });
  await run(person);
  const all = logs.join("\n");
  assert.ok(logs.length > 20 && /"sent"/.test(all) && /not_sent/.test(all) && /too_many/.test(all) && /spam_trap/.test(all) && /not_configured/.test(all));
  assert.doesNotMatch(all, /zanzibar|quux|899|whywhy|Friend|spamspam|203\.0|admin@|private-address|nonsense|re_test/i);
  for (const line of logs) assert.doesNotThrow(() => JSON.parse(line));
});
