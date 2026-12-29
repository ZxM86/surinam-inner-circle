// The email the administrator gets.
import assert from "node:assert/strict";
import { test } from "node:test";
import { compose, referenceFor } from "../lib/email.js";
import { FIELDS, validate } from "../lib/fields.js";
import { good, proposed } from "./helpers.js";

const about = { reference: "SIC-7F3K-92QD", submittedAt: new Date("2026-12-28T17:05:30Z") };
const email = (body, more) => compose(validate(body).values, { ...about, ...more });
const readable = (html) => html.replace(/<br>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code));

const profiles = { linkedin: "test-person", instagram: "@test", facebook: "test.person", tiktok: "test", snapchat: "test", x: "test", youtube: "test", website: "example.com" };

test("both versions hold everything the administrator needs", () => {
  const { subject, text, html } = email({ ...proposed, ...profiles, questions: "When do I hear back?" });
  assert.equal(subject, "New application: Test Applicant (SIC-7F3K-92QD)");
  for (const version of [text, readable(html)]) {
    for (const part of [
      "SIC-7F3K-92QD", "28 December 2026, 14:05 (Paramaribo time)", "Test Applicant", "27", "test@example.com", "+597 812 3456",
      "Dutch", "Meet partners", "Built <b>a shop</b>", "Ten years in retail", "When do I hear back?",
      "A member proposed me", "A Member", "TikTok", "Yes, the version of", "18 or older",
      "Reply to this email", "Check a link before you open it", "don’t report it as spam", "delete this email by",
    ]) assert.ok(version.includes(part), `missing: ${part}`);
    for (const { label } of Object.values(FIELDS).filter(({ label }) => label !== "Found us at")) assert.ok(version.includes(label), `missing label: ${label}`);
  }
  assert.match(email({ ...good, source: "Somewhere else", detail: "A podcast" }).text, /Found us at: A podcast/);
});

test("questions that weren't answered are left out", () => {
  const { text, html } = email(good);
  for (const version of [text, html]) {
    assert.doesNotMatch(version, /Social media|LinkedIn|Proposed by|In touch|Found us at|Questions for us/);
    assert.doesNotMatch(version, /undefined|null|NaN|\[object/);
  }
});

test("profiles can be opened from the email, and a website stays plain text", () => {
  const { text, html } = email({ ...good, ...profiles });
  for (const link of ["https://www.linkedin.com/in/test-person", "https://www.instagram.com/test", "https://www.tiktok.com/@test"]) {
    assert.ok(text.includes(link));
    assert.ok(html.includes(`<a href="${link}"`), link);
  }
  assert.ok(html.includes("https://example.com/"));
  assert.doesNotMatch(html, /href="https:\/\/example\.com/);
});

test("what an applicant types can't become part of the page", () => {
  const nasty = `<script>alert(1)</script><img src=x onerror=alert(1)>"'></td></table><a href="https://evil.example">Click</a>&lt;`;
  const { html } = email({ ...proposed, name: nasty.slice(0, 120), why: nasty, done: nasty, bring: nasty, questions: nasty, inviter: nasty.slice(0, 120) });
  assert.doesNotMatch(html, /<script|<img|onerror=[^&]*>|<a href="https:\/\/evil/);
  const plain = email(good).html, tags = (text) => text.match(/<\/?[a-z][^>]*>/gi).filter((tag) => tag !== "<br>").length;
  const extra = tags(email({ ...proposed, questions: "x" }).html) - tags(html);
  assert.equal(extra, 0, "typed text added or removed tags");
  assert.ok(tags(plain) > 20);
});

test("the subject is always one line", () => {
  assert.equal(email({ ...good, name: "Ann\r\nBcc: x@example.com\u2028Lee" }).subject, "New application: Ann Bcc: x@example.com Lee (SIC-7F3K-92QD)");
});

test("times are Paramaribo times, also when it's already tomorrow in UTC", () => {
  assert.match(email(good, { submittedAt: new Date("2027-01-01T02:59:00Z") }).text, /Submitted 31 December 2026, 23:59 \(Paramaribo time\)/);
  assert.match(email(good, { submittedAt: new Date("2027-01-01T03:00:00Z") }).text, /Submitted 1 January 2027, 00:00 \(Paramaribo time\)/);
});

test("the contact links open the right person", () => {
  const { text, html } = email({ ...good, phone: "+31 (0)6 1234 5678", email: "o'brien+x&y@example.com" });
  assert.match(text, /https:\/\/t\.me\/\+31612345678\n/);
  assert.match(text, /https:\/\/wa\.me\/31612345678\n/);
  assert.match(text, /\+31 \(0\)6 1234 5678 \(international: \+31612345678\)/);
  assert.match(html, /href="mailto:o&#39;brien%2Bx%26y@example\.com\?subject=Je%20aanmelding%20bij%20The%20Suriname%20Inner%20Circle%20\(SIC-7F3K-92QD\)"/);
  assert.match(email({ ...good, language: "English" }).html, /\?subject=Your%20application%20to/);
  assert.doesNotMatch(email(good).text, /international:/); // already typed that way
});

test("the date to delete by is always within the 6 months that the Terms promise", () => {
  for (let day = 0; day < 731; day++) {
    const submittedAt = new Date(Date.UTC(2027, 0, 1 + day, 12)), limit = new Date(submittedAt);
    limit.setUTCDate(1); limit.setUTCMonth(limit.getUTCMonth() + 6);
    limit.setUTCDate(Math.min(submittedAt.getUTCDate(), new Date(Date.UTC(limit.getUTCFullYear(), limit.getUTCMonth() + 1, 0)).getUTCDate()));
    const written = email(good, { submittedAt }).text.match(/delete this email by (.+?), also/)[1];
    assert.ok(new Date(`${written} 12:00 UTC`) <= limit, `${submittedAt.toISOString()} → ${written}`);
  }
});

test("the same application always gives exactly the same email", () => {
  assert.deepEqual(email(proposed), email(structuredClone(proposed)));
  assert.deepEqual(email(good, { submittedAt: new Date("2026-12-28T17:05:59Z") }), email(good)); // seconds aren't shown
});

test("a reference is short, easy to read out, and different for everyone", () => {
  const all = new Set(Array.from({ length: 20_000 }, (_, i) => referenceFor(`application-${i}`)));
  assert.equal(all.size, 20_000);
  for (const reference of all) assert.match(reference, /^SIC-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
  assert.equal(referenceFor("application-1"), referenceFor("application-1"));
});
