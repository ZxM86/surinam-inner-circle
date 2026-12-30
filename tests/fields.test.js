// The rules for every answer.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIELDS, phoneNumber, validate, profileLink } from "../lib/fields.js";
import { good, proposed } from "./helpers.js";

const wrong = (body) => Object.keys(validate(body).errors);

test("a complete application has no problems", () => {
  assert.deepEqual(wrong(good), []);
  assert.deepEqual(wrong(proposed), []);
  assert.deepEqual(wrong({ ...good, source: "Somewhere else", detail: "A podcast", questions: "When?" }), []);
});

test("every required answer is required, and blanks or other types don't count", () => {
  for (const [key, rule] of Object.entries(FIELDS)) {
    if (rule.optional) continue;
    for (const value of [undefined, null, "", "   ", "\n\t", 27, true, {}, ["x"]]) {
      assert.deepEqual(wrong({ ...proposed, [key]: value }).slice(0, 1), [key], `${key} = ${JSON.stringify(value)}`);
    }
  }
});

test("an empty body reports every required field", () => {
  assert.deepEqual(wrong({}), ["name", "age", "email", "phone", "language", "why", "done", "bring", "source", "terms", "consent"]);
});

test("an answer may be as long as the limit, and not one longer", () => {
  const base = { ...proposed, questions: "x" };
  for (const key of ["name", "why", "done", "bring", "questions", "inviter"]) {
    assert.deepEqual(wrong({ ...base, [key]: "x".repeat(FIELDS[key].max) }), []);
    assert.deepEqual(wrong({ ...base, [key]: "x".repeat(FIELDS[key].max + 1) }), [key]);
  }
  assert.deepEqual(wrong({ ...good, source: "Somewhere else", detail: "x".repeat(201) }), ["detail"]);
  // Some browsers send two characters per line break, while the page counts one.
  assert.deepEqual(wrong({ ...good, why: `${"x".repeat(1999)}${"\r\n".repeat(1000)}y` }), []);
});

test("only complete email addresses are accepted", () => {
  for (const email of ["a@b.co", "first.last+tag@sub.example.com", "o'brien@example.org", "x_1@xn--mnchen-3ya.de", "A@EXAMPLE.COM"]) {
    assert.deepEqual(wrong({ ...good, email }), [], email);
  }
  for (const email of ["nope", "a@b", "a@b.c", "a@b..com", "a@-b.com", "a@b-.com", ".a@b.com", "a.@b.com", "a..b@c.com", "a b@c.com", "a@b.com, c@d.com", "a@b.com\r\nBcc: c@d.com", "<a@b.com>", "a@b.com>", "a@b@c.com", "a@127.0.0.1", `${"x".repeat(65)}@b.com`]) {
    assert.deepEqual(wrong({ ...good, email }), ["email"], email);
  }
});

test("international phone numbers become what WhatsApp and Telegram need", () => {
  const numbers = {
    "+597 812 3456": "5978123456", "+597-8123456": "5978123456", "00597 8123456": "5978123456", "+597 42-1234": "597421234", // Suriname: mobile and landline
    "+31 6 1234 5678": "31612345678", "+31 (0)6 1234 5678": "31612345678", "+31 06 12345678": "31612345678", "0031 (0)6-12345678": "31612345678",
    "+1 (212) 555-0123": "12125550123", "+32 0470 12 34 56": "32470123456", "+39 06 1234 5678": "390612345678", // Italy keeps its 0
  };
  for (const [typed, expected] of Object.entries(numbers)) {
    assert.equal(phoneNumber(typed), expected, typed);
    assert.deepEqual(wrong({ ...good, phone: typed }), [], typed);
  }
  for (const phone of ["8123456", "0612345678", "+597 81234", "+597 81234567", "+0 1234567890", "+123456", "+1234567890123456", "+597 812 3456 / 865 1234", "+597 812 34a6", "@username", "+", "00"]) {
    assert.deepEqual(wrong({ ...good, phone }), ["phone"], phone);
  }
});

test("applicants have to be 18 or older", () => {
  for (const age of ["18", "27", "110"]) assert.deepEqual(wrong({ ...good, age }), [], age);
  for (const age of ["17", "0", "-20", "111", "200", "abc", "18.5", "1e2", "0x20", "२७"]) assert.deepEqual(wrong({ ...good, age }), ["age"], age);
});

test("the Terms are only accepted by the exact answer the checkbox gives", () => {
  for (const terms of ["no", "YES", "on", "true", "1", "yes please", true]) {
    assert.deepEqual(wrong({ ...good, terms }), ["terms"], String(terms));
    assert.deepEqual(wrong({ ...good, consent: terms }), ["consent"], String(terms));
  }
});

test("dropdown answers have to come from the dropdown", () => {
  assert.deepEqual(wrong({ ...good, source: "Twitter" }), ["source"]);
  assert.deepEqual(wrong({ ...good, source: "instagram" }), ["source"]);
  assert.deepEqual(wrong({ ...good, language: "Klingon" }), ["language"]);
  assert.deepEqual(wrong({ ...proposed, via: "Carrier pigeon" }), ["via"]);
});

test("a proposed applicant has to name the member and where they are in touch", () => {
  assert.deepEqual(wrong({ ...good, source: "A member proposed me" }), ["inviter", "via"]);
  assert.deepEqual(wrong({ ...proposed, inviter: "" }), ["inviter"]);
  assert.deepEqual(wrong({ ...proposed, inviter: "A" }), ["inviter"]);
  assert.deepEqual(wrong({ ...proposed, inviter: "12345" }), ["inviter"]);
  assert.deepEqual(wrong({ ...proposed, via: "" }), ["via"]);
});

test("follow-up answers that don't belong to the chosen source are left out", () => {
  const { values, errors } = validate({ ...good, inviter: "Someone Famous", via: "nonsense", detail: "x".repeat(9999) });
  assert.deepEqual(errors, {});
  assert.deepEqual([values.inviter, values.via, values.detail], ["", "", ""]);
  assert.equal(validate({ ...proposed, detail: "Elsewhere" }).values.detail, "");
});

test("only known fields come out, whatever goes in", () => {
  const { values } = validate(JSON.parse(`{"__proto__":{"admin":true},"constructor":"x","isAdmin":"yes","name":"Ann Lee"}`));
  assert.deepEqual(Object.keys(values), Object.keys(FIELDS));
  assert.equal(values.admin, undefined);
});

test("a username or a link becomes the link to that profile", () => {
  for (const [key, typed, link] of [
    ["linkedin", "test-person", "https://www.linkedin.com/in/test-person"], ["linkedin", "https://nl.linkedin.com/in/test-person/?utm_source=share", "https://nl.linkedin.com/in/test-person/"],
    ["linkedin", "linkedin.com/company/a-shop", "https://linkedin.com/company/a-shop"], ["instagram", "@test.person_1", "https://www.instagram.com/test.person_1"],
    ["instagram", "http://instagram.com/test?igsh=abc", "https://instagram.com/test"], ["facebook", "https://www.facebook.com/profile.php?id=1000&ref=x", "https://www.facebook.com/profile.php?id=1000"],
    ["tiktok", "@test", "https://www.tiktok.com/@test"], ["snapchat", "test", "https://www.snapchat.com/add/test"], ["x", "https://twitter.com/test", "https://twitter.com/test"],
    ["youtube", "test", "https://www.youtube.com/@test"], ["website", "example.com", "https://example.com/"], ["website", "http://shop.example.com/a?b=c", "http://shop.example.com/a?b=c"],
  ]) assert.equal(profileLink(key, typed), link);
});
test("a link that goes somewhere else is refused", () => {
  for (const [key, typed] of [
    ["linkedin", "https://evil.example/in/test"], ["linkedin", "https://linkedin.com.evil.example/in/test"], ["linkedin", "https://evil-linkedin.com/in/test"], ["linkedin", "https://linkedin.com@evil.example/in/x"],
    ["instagram", "instagram.com"], ["instagram", "https://instagram.com/"], ["instagram", "Test Person"], ["instagram", "javascript:alert(1)"], ["facebook", "https://facebook.com//evil.example"],
    ["x", "a"], ["website", "javascript:alert(1)"], ["website", "nothing"], ["website", "a site.com"], ["website", "ftp://example.com"],
  ]) {
    assert.equal(profileLink(key, typed), "", typed);
    assert.deepEqual(Object.keys(validate({ ...good, [key]: typed }).errors), [key]);
  }
});

test("invisible characters are taken out, and ordinary writing stays", () => {
  const read = (key, text) => validate({ ...good, [key]: text }).values[key];
  assert.equal(read("name", "Ann\r\nBcc: x@example.com"), "Ann Bcc: x@example.com");
  assert.equal(read("name", "  Ann\u0000 \u202Eeel\u202C\u200B  Lee\u2028 "), "Ann eel Lee");
  assert.equal(read("why", "one\r\ntwo\rthree\u2029four\u0007"), "one\ntwo\nthree\nfour");
  assert.equal(read("why", "lone \uD800 surrogate"), "lone  surrogate");
  for (const text of ["Zoë Müller-O’Brien", "李雷", "सरिता", "👨‍👩‍👧 🇸🇷", "नमस्ते क्‍ष"]) assert.equal(read("why", text), text);
});

test("no answer can keep the checks busy", () => {
  const started = performance.now();
  for (const text of ["a".repeat(50_000), "a.".repeat(25_000), `a@${"a-".repeat(25_000)}`, `a@${"a.".repeat(25_000)}`, "+".repeat(50_000), `+${"1 ".repeat(25_000)}`, "\r\n".repeat(25_000), "\u202e".repeat(50_000)]) {
    for (const key of Object.keys(FIELDS)) validate({ ...proposed, [key]: text });
  }
  assert.ok(performance.now() - started < 1500, `took ${Math.round(performance.now() - started)} ms`);
});
