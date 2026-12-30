// The real page scripts and the real function together, in both languages.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { POST } from "../api/apply.js";
import { phoneNumber, profileLink } from "../lib/fields.js";
import { captureLogs, configure, fakeResend, good, proposed, request } from "./helpers.js";
import { openPage } from "./page.js";

const { language, requestId, ...answers } = good;
const TEXTS = {
  en: { sent: "Your application is in.", connection: /check your connection/, ours: /on our side/, limit: /wait ten minutes/, check: "Check this answer.", button: "Send application", sending: "Sending…" },
  nl: { sent: "Je aanmelding is binnen.", connection: /controleer je verbinding/, ours: /aan onze kant/, limit: /wacht tien minuten/, check: "Controleer dit antwoord.", button: "Verstuur aanmelding", sending: "Bezig met versturen…" },
};
let resend, calls;
beforeEach(() => { configure(); captureLogs(); resend = fakeResend(); calls = []; });

// What a browser does with the page's fetch: it goes to the function.
const online = (url, { body, headers }) => { calls.push(JSON.parse(body)); return POST(request(body, headers)); };
const offline = async () => { throw new TypeError("Failed to fetch"); };
const replies = (status, body = "{}") => async () => new Response(body, { status });

const later = () => new Promise((done) => setTimeout(done, 5));

// The text alone proves nothing, because it's in the page from the start.
const succeeded = (page) => page.shown("sent") && !page.shown("form") && !page.shown("problem") && page.shown("sent-reference") && page.text("reference").startsWith("SIC-");

for (const [code, text] of Object.entries(TEXTS)) {
  const open = (fetch = online) => { const page = openPage({ language: code, fetch }); page.fill(answers); return page; };
  // The page's own fetch is fixed when it opens, so these tests switch what's behind it.
  const switchable = (first) => { const line = { now: first }; return { line, page: open((...parts) => line.now(...parts)) }; };

  test(`${code}: a complete application arrives, and the applicant sees the same reference as the administrator`, async () => {
    const page = open();
    await page.submit();
    assert.ok(succeeded(page));
    assert.equal(page.text("sent-title"), text.sent);
    assert.ok(resend.emails[0].subject.includes(page.text("reference")));
    assert.match(resend.emails[0].text, new RegExp(`Preferred language: ${code === "nl" ? "Dutch" : "English"}`));
    assert.equal(page.value("why"), ""); // emptied after it was sent
  });

  test(`${code}: an empty form says what is missing and sends nothing`, async () => {
    const page = openPage({ language: code, fetch: online });
    await page.submit();
    assert.deepEqual(page.errors(), ["name", "age", "email", "phone", "why", "done", "bring", "source", "terms", "consent"]);
    assert.equal(page.focused(), "name");
    assert.equal(calls.length, 0);
  });

  test(`${code}: every kind of failure has its own message, and the answers stay`, async () => {
    for (const [fetch, message] of [
      [offline, text.connection], [replies(200, "<html>hotel wifi</html>"), text.connection], [replies(200), text.connection],
      [replies(429), text.limit], [replies(429, "<html>Too many requests</html>"), text.limit], // Cloudflare's firewall doesn't answer with JSON
      [replies(502), text.ours], [replies(503), text.ours], [replies(504, "FUNCTION_INVOCATION_TIMEOUT"), text.ours], [replies(422, '{"fields":{"language":"x"}}'), text.ours],
    ]) {
      const page = open(fetch);
      await page.submit();
      assert.ok(page.shown("problem") && page.shown("form") && !page.shown("sent"), String(message));
      assert.match(page.text("problem"), message);
      assert.equal(page.text("send"), text.button);
      assert.ok(!page.busy());
      for (const id of ["name", "email", "why", "done", "bring"]) assert.equal(page.value(id), answers[id]);
    }
  });

  test(`${code}: a problem that only the server sees shows up at the field`, async () => {
    const page = open();
    page.fill({ email: "name@example..com" });
    await page.submit();
    assert.deepEqual(page.errors(), ["email"]);
    assert.equal(page.text("email-error"), text.check);
    assert.equal(page.focused(), "email");
    page.fill({ email: "name@example.com" });
    await page.submit();
    assert.ok(succeeded(page));
  });

  test(`${code}: clicking twice sends once`, async () => {
    const page = open();
    const both = [page.submit(), page.submit()];
    assert.equal(page.text("send"), text.sending);
    await Promise.all(both);
    assert.equal(calls.length, 1);
    assert.equal(resend.emails.length, 1);
  });

  test(`${code}: sending again after the connection broke gives one email`, async () => {
    const { line, page } = switchable(async (...parts) => { await online(...parts); throw new TypeError("Failed to fetch"); });
    await page.submit(); // it arrived, but the applicant can't know
    assert.match(page.text("problem"), text.connection);
    line.now = online;
    await later();
    await page.submit();
    assert.ok(succeeded(page));
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[1], calls[0]); // also the time, or a retry in the next minute would be a new email
    assert.equal(resend.emails.length, 1);
  });

  test(`${code}: correcting an answer after a failure works, under the same reference`, async () => {
    const { line, page } = switchable(async (...parts) => { await online(...parts); throw new TypeError("Failed to fetch"); });
    await page.submit();
    page.fill({ why: "A better reason" });
    line.now = online;
    await later();
    await page.submit();
    assert.ok(calls[1].submittedAt > calls[0].submittedAt);
    assert.ok(succeeded(page));
    assert.deepEqual(resend.emails.map(({ text }) => /A better reason/.test(text)), [false, true]);
    assert.equal(resend.emails[0].subject, resend.emails[1].subject);
  });
}

test("the page and the function agree on names", async () => {
  const page = openPage({ fetch: replies(502) });
  for (const [name, fine] of [["Ann Lee", true], ["Li", true], ["李娜", true], ["Ünal-2", true], ["A", false], ["12", false], ["+597 812 3456", false], ["--", false], ["😀😀", false]]) {
    const typed = { ...answers, name, source: proposed.source, inviter: name, via: proposed.via };
    page.fill(typed);
    await page.submit();
    assert.deepEqual(page.errors(), fine ? [] : ["name", "inviter"], name);
    const answer = await (await POST(request({ ...good, ...typed }))).json();
    assert.deepEqual(Object.keys(answer.fields ?? {}), page.errors(), name);
  }
  assert.equal(page.text("name-error"), "Enter your name.");
  assert.equal(page.text("inviter-error"), "Enter the name of the member who proposed you.");
});

test("follow-up answers are only sent when they belong to the choice", async () => {
  const page = openPage({ fetch: online });
  page.fill({ ...answers, source: "A member proposed me" });
  assert.ok(page.shown("invite") && !page.shown("elsewhere"));
  await page.submit();
  assert.deepEqual(page.errors(), ["inviter", "via"]);
  page.fill({ inviter: proposed.inviter, via: proposed.via });
  await page.submit();
  assert.match(resend.emails[0].text, /Proposed by: A Member/);

  const other = openPage({ fetch: online });
  other.fill({ ...answers, source: "A member proposed me", inviter: "A Member", via: "TikTok" });
  other.fill({ source: "Somewhere else", detail: "A podcast" });
  await other.submit();
  assert.match(resend.emails[1].text, /Found us at: A podcast/);
  assert.doesNotMatch(resend.emails[1].text, /A Member/);
  assert.deepEqual([calls[1].inviter, calls[1].via], ["", ""]); // it doesn't even leave the page
});

test("changing the language also changes a message that is already there", async () => {
  const page = openPage({ language: "en", fetch: offline });
  page.fill(answers);
  await page.submit();
  assert.match(page.text("problem"), TEXTS.en.connection);
  await page.say("nl");
  assert.match(page.text("problem"), TEXTS.nl.connection);
});

test("the preview on GitHub Pages shows every step and sends nothing", async () => {
  const page = openPage({ fetch: online, preview: true });
  page.fill(answers);
  await page.submit();
  assert.ok(page.shown("sent") && !page.shown("sent-reference"));
  assert.equal(page.text("sent-title"), "This is what an applicant sees next.");
  assert.equal(calls.length, 0);
});

test("only the social media that someone chose are sent, and wrong ones show a message", async () => {
  const page = openPage({ fetch: online });
  assert.ok(!page.shown("social-fields"));
  page.fill({ ...answers, use_linkedin: "yes", linkedin: "Test Person", use_x: "", x: "not chosen" });
  assert.ok(page.shown("social-fields") && page.shown("social_linkedin") && !page.shown("social_x"));
  await page.submit();
  assert.deepEqual(page.errors(), ["linkedin"]);
  page.fill({ linkedin: "test-person" });
  await page.submit();
  assert.ok(succeeded(page));
  assert.deepEqual([calls[0].linkedin, calls[0].x], ["test-person", ""]);
});

test("the page and the function agree on social media", async () => {
  const page = openPage({ fetch: replies(502) });
  for (const id of ["linkedin", "instagram", "facebook", "tiktok", "snapchat", "x", "youtube", "website"]) {
    for (const typed of [
      "test", "@test", "@@test", "te st", "a", "ab", "Zoë", "test.person", "linkedin.com", "linkedin.com/in/test", "https://www.instagram.com/test/", "https://facebook.com/profile.php?id=1", "fb.com/test", "tiktok.com/@test",
      "https://snapchat.com/add/test", "x.com/test", "twitter.com/test", "https://youtu.be/test", "https://youtube.com/@test", "https://youtube.com", "https://evil.example/test", "https://x.com.evil.example/test",
      "https://x.com@evil.example/", "javascript:alert(1)", "example.com", "http://example.com:8080/a?b#c", "https://example.com//a", "x.com//test", "x.com/?a", "https://-", "ftp://x.com/test", "netflix.com/test",
    ]) {
      page.fill({ ...answers, [`use_${id}`]: "yes", [id]: typed });
      await page.submit();
      assert.equal(page.errors().includes(id), profileLink(id, typed) === "", `${id}: ${typed}`);
      page.fill({ [`use_${id}`]: "", [id]: "" });
    }
  }
});

test("the page and the function agree on phone numbers", async () => {
  const page = openPage({ fetch: replies(502) });
  for (const phone of [
    "+597 812 3456", "+597 42-1234", "+597 81234", "+597 81234567", "00597 8123456", "+597 0 812 3456", "+31 (0)6 1234 5678", "+31 06 12345678", "+1 (212) 555-0123",
    "+39 06 1234 5678", "+123456", "+1234567", "+12345678", "+123456789012345", "+1234567890123456", "+0 1234567890", "+597 812 3456 / 865 1234", "+597 812 34a6", "8123456", "0612345678", "@username",
  ]) {
    page.fill({ ...answers, phone });
    await page.submit();
    assert.equal(page.errors().includes("phone"), phoneNumber(phone) === "", phone);
  }
});
