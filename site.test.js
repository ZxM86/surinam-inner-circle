// Checks that both languages are complete, and that the page, the function and the settings agree.
// Run with: npm test
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { FIELDS, TERMS_VERSION } from "./lib/fields.js";

const read = (name) => readFileSync(new URL(`./site/${name}`, import.meta.url), "utf8");
const PAGES = ["index.html", "404.html", "terms.html", "terms-nl.html"];
const page = read("index.html").replace(/<!--[\s\S]*?-->/g, ""), script = read("main.js");
// lang.js is a plain browser script, so take only its TEXT object.
const source = read("lang.js");
const TEXT = new Function(`${source.slice(source.indexOf("const TEXT"), source.indexOf("const lang ="))}; return TEXT;`)();
const marked = [...(page + read("404.html")).matchAll(/data-t(?:-label)?="(\w+)"/g)].map((m) => m[1]);

test("every marked text has a Dutch version", () => {
  assert.deepEqual(marked.filter((key) => !TEXT.nl[key]), []);
});
test("every script message exists in both languages", () => {
  assert.deepEqual(Object.keys(TEXT.en).filter((key) => !TEXT.nl[key]), []);
  const used = [...script.matchAll(/"((?:need|bad|too|preview|chat|sent|notSent|sending|checkAnswer|send)[A-Za-z]*)"/g)].map((m) => m[1]);
  assert.deepEqual(used.filter((key) => !TEXT.en[key] && !marked.includes(key)), []);
});
test("Dutch has no leftovers that the page doesn't use", () => {
  assert.deepEqual(Object.keys(TEXT.nl).filter((key) => !TEXT.en[key] && !marked.includes(key)), []);
});
test("both Terms pages have the same sections", () => {
  const ids = (name) => [...read(name).matchAll(/<li id="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids("terms-nl.html"), ids("terms.html"));
});

test("a visitor who reads the Terms in Dutch comes back to the Dutch page", () => {
  const back = [...read("terms-nl.html").matchAll(/href="(index\.html[^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(back, ["index.html?lang=nl", "index.html?lang=nl#apply", "index.html?lang=nl#apply"]);
});
test("the language buttons can be called by what they show", () => {
  for (const name of PAGES) {
    const buttons = [...read(name).matchAll(/data-lang="\w+"[^>]* aria-label="([^"]+)"[^>]*>(\w+)</g)];
    assert.equal(buttons.length, 2, name);
    for (const [, label, shown] of buttons) assert.ok(label.startsWith(shown), `${name}: ${label}`);
  }
});

/* ---------- The page and lib/fields.js ---------- */

const attributes = (id) => page.match(new RegExp(`<(?:input|textarea|select)[^>]* id="${id}"[^>]*>`))?.[0] ?? "";
const onServer = Object.entries(FIELDS).filter(([key]) => key !== "language"); // main.js adds the language

test("the form asks exactly the questions that the function checks", () => {
  const asked = [...page.matchAll(/<(?:input|textarea|select)[^>]* id="(\w+)" name="(\w+)"/g)];
  for (const [, id, name] of asked) assert.equal(id, name);
  assert.deepEqual(asked.map((m) => m[1]).filter((name) => name !== "leave_empty").sort(), onServer.map(([key]) => key).sort());
});
test("required answers and maximum lengths are the same on both sides", () => {
  for (const [key, rule] of onServer) {
    assert.equal(/ required/.test(attributes(key)), !rule.optional, `required: ${key}`);
    if (rule.max) assert.equal(Number(attributes(key).match(/maxlength="(\d+)"/)?.[1]), rule.max, `maxlength: ${key}`);
  }
});
test("the dropdowns offer exactly the answers that the function accepts", () => {
  for (const key of ["source", "via"]) {
    const select = page.match(new RegExp(`<select id="${key}"[\\s\\S]*?</select>`))[0];
    const offered = [...select.matchAll(/<option(?: value="([^"]*)")?[^>]*>([^<]*)/g)].map(([, value, text]) => value ?? text).filter(Boolean);
    assert.deepEqual(offered, FIELDS[key].options);
  }
});
test("the email names the version of the Terms that is online, and both languages have the same one", () => {
  const months = { en: "January February March April May June July August September October November December", nl: "januari februari maart april mei juni juli augustus september oktober november december" };
  const version = (name, words, code) => {
    const [, day, month, year] = read(name).match(new RegExp(`${words} (\\d+) (\\w+) (\\d{4})`));
    return `${day} ${months.en.split(" ")[months[code].split(" ").indexOf(month)]} ${year}`;
  };
  assert.equal(version("terms.html", "Version of", "en"), TERMS_VERSION, "The Terms changed: update TERMS_VERSION in lib/fields.js");
  assert.equal(version("terms-nl.html", "Versie van", "nl"), TERMS_VERSION);
});

/* ---------- What goes online ---------- */

test("the share image is small enough for WhatsApp and has the size that the page says", () => {
  const image = readFileSync(new URL("./site/assets/og.png", import.meta.url));
  assert.ok(image.length < 300_000, `${image.length} bytes`);
  const says = (name) => Number(page.match(new RegExp(`og:image:${name}" content="(\\d+)"`))?.[1]);
  assert.deepEqual([says("width"), says("height")], [image.readUInt32BE(16), image.readUInt32BE(20)]);
});
test("every picture, style and script that a page names exists", () => {
  for (const name of [...PAGES, "styles.css"]) {
    const text = read(name).replace(/<!--[\s\S]*?-->/g, "");
    for (const [, path] of text.matchAll(/(?:src|href|content)="\/?((?:assets\/)?[\w./-]+\.(?:webp|png|svg|woff2|css|js))"|url\("(assets\/[^"]+)"\)/g)) if (path) readFileSync(new URL(`./site/${path}`, import.meta.url));
  }
});
test("the page for a wrong address works at any depth", () => {
  const links = [...read("404.html").matchAll(/(?:src|href)="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(links.filter((link) => !link.startsWith("/")), []);
});
test("the chat has a complete WhatsApp number", () => {
  assert.match(page, /id="chat" data-number="[1-9]\d{7,14}"/);
});
test("the spam trap has no name that a browser fills in by itself", () => {
  const trap = page.match(/<div class="trap"[\s\S]*?<\/div>/)[0];
  assert.match(trap, /name="leave_empty" tabindex="-1" autocomplete="off"/);
  assert.doesNotMatch(trap, /company|business|organi[sz]ation|website|url|address|city|phone|mail|title/i);
});
test("/api holds only what should have a public address", () => {
  assert.deepEqual(readdirSync(new URL("./api/", import.meta.url)), ["apply.js"]);
});
test("the pages need nothing that the security policy blocks", () => {
  const { headers } = JSON.parse(readFileSync(new URL("./vercel.json", import.meta.url), "utf8"));
  const policy = headers[0].headers.find(({ key }) => key === "Content-Security-Policy").value;
  assert.match(policy, /default-src 'none'.*script-src 'self';.*frame-ancestors 'none'/);
  assert.doesNotMatch(policy, /unsafe|https?:|\*/);
  for (const name of PAGES) {
    const html = read(name).replace(/<!--[\s\S]*?-->/g, "");
    assert.doesNotMatch(html, /<style|\sstyle="|\son\w+="|<script(?![^>]*\ssrc=)|<(?:script|img|link)[^>]*(?:src|href)="(?:https?:)?\/\//, name);
  }
});
test("nothing that belongs on the server is in the pages", () => {
  for (const name of [...PAGES, "main.js", "lang.js"]) assert.doesNotMatch(read(name), /RESEND|MAIL_TO|MAIL_FROM|re_[A-Za-z0-9]{8}/, name);
});
