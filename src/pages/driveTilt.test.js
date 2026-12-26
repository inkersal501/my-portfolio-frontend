import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leanFrom, steerFrom } from './driveTilt.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} is not close to ${expected}`);

test('a phone lying flat leans by its left-right tilt', () => {
  near(leanFrom(0, 20), 20);
  near(leanFrom(0, -20), -20);
});

test('an upright phone turned like a wheel does not jump or flip', () => {
  near(leanFrom(90, 0), 0);
  // The same clockwise turn is reported either side of vertical with very different raw values.
  const before = leanFrom(75, 60);
  const after = leanFrom(105, -60);
  near(before, after);
  assert.ok(before > 0);
});

test('sideways phones steer the same way in both landscape directions', () => {
  near(leanFrom(15, 0, 90), 15);
  near(leanFrom(-15, 0, 270), 15);
  near(leanFrom(-15, 0, -90), 15);
  near(leanFrom(-15, 0, 90), -15);
});

test('steering ignores small wobbles, respects the centre and stops at full lock', () => {
  assert.equal(steerFrom(2, 0), 0);
  assert.equal(steerFrom(10, 9), 0);
  assert.equal(steerFrom(60, 0), 1);
  assert.equal(steerFrom(-60, 0), -1);
  assert.ok(steerFrom(12, 0, 16) > steerFrom(12, 0, 32));
});
