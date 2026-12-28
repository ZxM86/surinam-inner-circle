// The limit per visitor.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createLimiter } from "../lib/limit.js";

test("it allows the maximum, then says how long to wait, then allows again", () => {
  const wait = createLimiter({ max: 3, window: 1000 });
  assert.deepEqual([wait("a", 0), wait("a", 100), wait("a", 200)], [0, 0, 0]);
  assert.equal(wait("a", 300), 700);
  assert.equal(wait("a", 999), 1);
  assert.equal(wait("a", 1000), 0); // the first one is a full window ago
  assert.equal(wait("a", 1001), 99);
});
test("being refused doesn't make the wait longer", () => {
  const wait = createLimiter({ max: 1, window: 1000 });
  wait("a", 0);
  for (let time = 1; time < 1000; time++) assert.equal(wait("a", time), 1000 - time);
  assert.equal(wait("a", 1000), 0);
});
test("visitors don't count for each other", () => {
  const wait = createLimiter({ max: 1, window: 1000 });
  assert.deepEqual([wait("a", 0), wait("b", 0), wait("a", 1), wait("b", 1)], [0, 0, 999, 999]);
});
test("it remembers a limited number of visitors, the most recent ones", () => {
  const wait = createLimiter({ max: 1, window: 1e9, remember: 100 });
  for (let i = 0; i < 1000; i++) wait(`visitor ${i}`, i);
  assert.ok(wait("visitor 999", 1000) > 0);
  assert.equal(wait("visitor 1", 1000), 0);
});
