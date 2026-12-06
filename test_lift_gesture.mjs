import assert from "node:assert/strict";
import { test } from "node:test";
import { createDyeGesture, createTrackedSoak } from "./lift-gesture.js";

function hand({ x = 0, y = 0, open = true } = {}) {
  const points = Array.from({ length: 21 }, () => ({ x: .5 + x, y: .64 + y }));
  for (const [finger, offset] of [5, 9, 13, 17].map((index, position) => [index, (position - 1.5) * .022])) {
    points[finger] = { x: .5 + x + offset, y: .55 + y };
    points[finger + 1] = { x: .5 + x + offset, y: .49 + y };
    points[finger + 3] = { x: .5 + x + offset, y: (open ? .42 : .55) + y };
  }
  return points;
}

test("the first downward movement moves the cloth before reaching the liquid", () => {
  const gesture = createDyeGesture();
  assert.equal(gesture.update(hand(), "dip").movement, 0);
  const first = gesture.update(hand({ y: .045 }), "dip").movement;
  const second = gesture.update(hand({ y: .09 }), "dip").movement;
  assert.ok(first > 0 && second > first && second < 1);
  assert.equal(gesture.update(hand({ y: .16 }), "dip").movement, 1);
});

test("a quick lift starts from the bottom of the dip even across a missing frame", () => {
  const gesture = createDyeGesture();
  gesture.update(hand(), "dip");
  gesture.update(hand({ y: .16 }), "dip");
  assert.equal(gesture.update(undefined, "lift").palm, null);
  assert.equal(gesture.update(hand({ y: .025 }), "lift").movement, 1);
});

test("sideways movement, a closed hand and an implausible downward jump do not dip", () => {
  for (const options of [{ x: .35, y: .18 }, { y: .18, open: false }, { y: .34 }]) {
    const gesture = createDyeGesture();
    gesture.update(hand(), "dip");
    assert.equal(gesture.update(hand(options), "dip").movement ?? 0, 0);
  }
});

test("reversing direction lowers the live displacement without rearming", () => {
  const gesture = createDyeGesture();
  gesture.update(hand(), "dip");
  const deeper = gesture.update(hand({ y: .1 }), "dip").movement;
  const shallower = gesture.update(hand({ y: .06 }), "dip").movement;
  assert.ok(deeper > shallower && shallower > 0);
});

test("lost hands and stalled frames do not add dye time", () => {
  const clock = createTrackedSoak(0);
  clock.sample(45, true);
  clock.sample(90, true);
  clock.sample(140, false);
  clock.sample(310, true);
  clock.sample(360, true);
  clock.sample(610, true);
  assert.equal(clock.elapsed, 140);
  assert.equal(clock.lost(1209), false);
  assert.equal(clock.lost(1210), true);
});
