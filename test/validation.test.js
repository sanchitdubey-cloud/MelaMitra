import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_LIMIT,
  MAX_PAGE,
  isValidCoord,
  isValidIsoDate,
  isValidPositiveId,
  parseLayout,
  parsePositiveInt,
  toCsv,
} from '../server/utils.js';

test('parsePositiveInt enforces lower and upper pagination bounds', () => {
  assert.equal(parsePositiveInt('abc', 1, MAX_PAGE), 1);
  assert.equal(parsePositiveInt('-5', 1, MAX_PAGE), 1);
  assert.equal(parsePositiveInt('0', 1, MAX_PAGE), 1);
  assert.equal(parsePositiveInt('3.9', 1, MAX_PAGE), 3);
  assert.equal(parsePositiveInt('999999999', 1, MAX_PAGE), MAX_PAGE);
  assert.equal(parsePositiveInt('500', 9, MAX_LIMIT), MAX_LIMIT);
});

test('isValidIsoDate accepts real YYYY-MM-DD dates and rejects invalid ones', () => {
  assert.equal(isValidIsoDate('2027-01-16'), true);
  assert.equal(isValidIsoDate('2027-02-30'), false);
  assert.equal(isValidIsoDate('16-01-2027'), false);
  assert.equal(isValidIsoDate(''), false);
  assert.equal(isValidIsoDate(null), false);
});

test('isValidCoord enforces latitude and longitude ranges', () => {
  assert.equal(isValidCoord(26.9124, 75.7873), true);
  assert.equal(isValidCoord(-90, 180), true);
  assert.equal(isValidCoord(91, 75), false);
  assert.equal(isValidCoord(26, -181), false);
  assert.equal(isValidCoord(Number.NaN, 75), false);
});

test('isValidPositiveId validates strict positive integer IDs', () => {
  assert.equal(isValidPositiveId('42'), true);
  assert.equal(isValidPositiveId(1), true);
  assert.equal(isValidPositiveId('0'), false);
  assert.equal(isValidPositiveId('-3'), false);
  assert.equal(isValidPositiveId('12abc'), false);
});

test('toCsv neutralizes formula injection prefixes', () => {
  const csv = toCsv([
    { name: '=SUM(A1:A2)', note: '+1234', safe: 'Jaipur Pottery' },
    { name: '@cmd', note: '-10', safe: 'Hello, "World"' },
  ]);
  assert.match(csv, /'=SUM\(A1:A2\)/);
  assert.match(csv, /'\+1234/);
  assert.match(csv, /'@cmd/);
  assert.match(csv, /'-10/);
  assert.match(csv, /"Hello, ""World"""/);
});

test('parseLayout returns valid default floors for malformed JSON', () => {
  const layout = parseLayout('{not-json', 20);
  assert.ok(Array.isArray(layout.floors));
  assert.ok(layout.floors.length >= 1);
  assert.equal(
    layout.floors.reduce((sum, f) => sum + f.stalls, 0),
    20,
  );
});
