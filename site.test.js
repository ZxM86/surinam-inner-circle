// Checks that both languages are complete. Run with: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (name) => readFileSync(new URL(`./site/${name}`, import.meta.url), "utf8");
const page = read("index.html").replace(/<!--[\s\S]*?-->/g, ""), script = read("main.js");
// lang.js is a plain browser script, so take only its TEXT object.
const source = read("lang.js");
const TEXT = new Function(`${source.slice(source.indexOf("const TEXT"), source.indexOf("const lang ="))}; return TEXT;`)();
const marked = [...page.matchAll(/data-t(?:-label)?="(\w+)"/g)].map((m) => m[1]);

test("every marked text in index.html has a Dutch version", () => {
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
