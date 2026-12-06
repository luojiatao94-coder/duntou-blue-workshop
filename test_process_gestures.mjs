import assert from "node:assert/strict";
import { test } from "node:test";
import { createLoomGesture, createHangGesture } from "./process-gestures.js";

const palm = (x, y) => ({ x, y });
const pair = (x1, y1, x2, y2) => [palm(x1, y1), palm(x2, y2)];

test("one hand moves the shuttle, presses, and confirms with a continuous hold", () => {
  const read = createLoomGesture();
  assert.equal(read(palm(.35, .42), 0).phase, "throw");
  const mid = read(palm(.43, .42), 75);
  assert.ok(mid.pose.shuttle > 0 && mid.pose.shuttle < 1);
  assert.equal(read(palm(.52, .42), 130).phase, "press");
  assert.equal(read(palm(.52, .47), 190).phase, "press");
  const still = palm(.52, .54);
  assert.equal(read(still, 240).phase, "confirm");
  assert.equal(read(still, 480).commit, false);
  read(null, 510);
  assert.equal(read(still, 590).commit, false);
  assert.equal(read(still, 890).commit, false);
  assert.equal(read(still, 930).commit, true);
});

test("a descending hand cannot trigger the horizontal shuttle", () => {
  const read = createLoomGesture();
  read(palm(.25, .40), 0);
  assert.equal(read(palm(.43, .62), 80).phase, "throw");
});

test("the next row brings the shuttle back in the opposite direction", () => {
  const read = createLoomGesture(-1);
  read(palm(.64, .40), 0);
  assert.equal(read(palm(.70, .40), 60).pose.shuttle, 0);
  assert.equal(read(palm(.52, .40), 120).phase, "press");
});

test("a spread cloth rises only with two hands and must stay open", () => {
  const read = createHangGesture();
  assert.equal(read(pair(.15, .55, .82, .55)).pose.spread, 0);
  read(pair(.40, .55, .62, .56));
  const opening = read(pair(.34, .55, .66, .56));
  assert.ok(opening.pose.spread > 0 && opening.pose.spread < 1);
  assert.equal(read(pair(.27, .55, .75, .56)).phase, "raise");
  assert.equal(read(pair(.27, .33, .75, .54)).commit, false);
  assert.equal(read(pair(.40, .36, .62, .37)).phase, "spread");
  assert.equal(read(pair(.25, .56, .75, .56)).phase, "raise");
  assert.equal(read(pair(.25, .40, .75, .40)).commit, true);
});
