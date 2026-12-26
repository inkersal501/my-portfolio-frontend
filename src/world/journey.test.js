import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceFor, flightWindow, journeyAt, popEase } from './journey.js';

const wide = [0, 1, 2].map(() => flightWindow(800, false, 0));

test('the journey starts at the first island and ends at the last', () => {
  assert.equal(journeyAt([0, 1000, 2000], wide), 0);
  assert.equal(journeyAt([-2000, -1000, 0], wide), 2);
});

test('on phones the next island is in place before its space fills the screen', () => {
  for (const copyHeight of [250, 560, 1400]) {
    const { start, end } = flightWindow(844, true, copyHeight);
    assert.ok(start - end >= 844 * 0.39, 'the flight is not rushed');
    assert.ok(end >= 100, 'the flight ends before the section reaches the top');
    // The last island has mostly left the screen when the flight begins.
    assert.ok(start - copyHeight <= 844 * 0.35);
  }
});

test('scrolling only ever moves the journey forward', () => {
  let previous = -1;
  for (let scroll = 0; scroll <= 3000; scroll += 25) {
    const now = journeyAt([0, 1000, 1900, 2800].map((top) => top - scroll), wide);
    assert.ok(now >= previous);
    previous = now;
  }
});

test('smaller layout slots move the camera further away', () => {
  assert.ok(distanceFor(5, 300, 800, 40) > distanceFor(5, 600, 800, 40));
});

test('pop easing starts at nothing, overshoots and settles at full size', () => {
  assert.ok(Math.abs(popEase(0)) < 1e-9);
  assert.equal(popEase(1), 1);
  assert.ok(popEase(0.7) > 1);
});
