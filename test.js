'use strict';

const test = require('node:test');
const assert = require('node:assert');
const ExactJSON = require('./index.cjs');
const { parse, stringify, typeOf, NumberLiteral } = ExactJSON;

test('integers beyond Number.MAX_SAFE_INTEGER keep every digit', () => {
  const d = parse('{"id":12345678901234567890}');
  assert.ok(d.id instanceof NumberLiteral);
  assert.strictEqual(String(d.id), '12345678901234567890');
  assert.strictEqual(typeOf(d.id), 'number');
});

test('trailing zeros survive', () => {
  assert.strictEqual(String(parse('{"v":1.0}').v), '1.0');
  assert.strictEqual(String(parse('{"v":100.50}').v), '100.50');
});

test('exponent notations survive', () => {
  assert.strictEqual(String(parse('{"v":1e21}').v), '1e21');
  assert.strictEqual(String(parse('{"v":1E+21}').v), '1E+21');
  assert.strictEqual(String(parse('{"v":-1.5e-10}').v), '-1.5e-10');
});

test('negative zero survives', () => {
  assert.strictEqual(String(parse('{"v":-0}').v), '-0');
});

test('ordinary numbers stay plain numbers', () => {
  const d = parse('{"a":0,"b":42,"c":-7,"d":0.1,"e":1.5}');
  assert.strictEqual(typeof d.a, 'number');
  assert.strictEqual(d.b, 42);
  assert.strictEqual(d.c, -7);
  assert.strictEqual(d.d, 0.1);
  assert.strictEqual(d.e, 1.5);
});

test('a document with no lossy literal is returned untouched', () => {
  const d = parse('{"a":1,"b":"x"}');
  assert.ok(!(d.a instanceof NumberLiteral));
  assert.strictEqual(d.a, 1);
});

test('strings are never treated as numbers', () => {
  const d = parse('{"s":"12345678901234567890"}');
  assert.strictEqual(typeof d.s, 'string');
  assert.strictEqual(d.s, '12345678901234567890');
});

test('strings containing a NUL character are preserved', () => {
  const d = parse('{"s":"a\\u0000b"}');
  assert.strictEqual(d.s, 'a\u0000b');
  assert.strictEqual(d.s.length, 3);
});

test('a string that begins with the sentinel is not turned into a number', () => {
  const d = parse('{"s":"\\u0000123"}');
  assert.strictEqual(typeof d.s, 'string');
  assert.strictEqual(d.s, '\u0000123');
});

test('object keys that look like lossy numbers are left alone', () => {
  const d = parse('{"1.0":1,"12345678901234567890":2}');
  assert.deepStrictEqual(Object.keys(d), ['1.0', '12345678901234567890']);
});

test('nested structures are walked completely', () => {
  const d = parse('{"a":[{"b":[12345678901234567890,1.0]}]}');
  assert.strictEqual(String(d.a[0].b[0]), '12345678901234567890');
  assert.strictEqual(String(d.a[0].b[1]), '1.0');
  assert.strictEqual(d.a[0].b.length, 2);
});

test('unicode keys and values survive', () => {
  const d = parse('{"中文":"测试 🚀","emoji":"👨‍👩‍👧‍👦"}');
  assert.strictEqual(d['中文'], '测试 🚀');
  assert.strictEqual(d.emoji, '👨‍👩‍👧‍👦');
});

test('invalid JSON still throws a SyntaxError', () => {
  assert.throws(() => parse('{"a":1,'), SyntaxError);
  assert.throws(() => parse('{"a":1e}'), SyntaxError);
  assert.throws(() => parse(''), SyntaxError);
});

test('round trip reproduces the source exactly', () => {
  const src = '{"id":12345678901234567890,"price":1.0,"exp":1e21,"zero":-0,"n":42,"s":"a\\u0000b"}';
  assert.strictEqual(stringify(parse(src)), src);
});

test('round trip with indentation keeps literals', () => {
  const out = stringify(parse('{"id":12345678901234567890}'), 2);
  assert.strictEqual(out, '{\n  "id": 12345678901234567890\n}');
});

test('stringify leaves ordinary data untouched', () => {
  assert.strictEqual(stringify({ a: 1, b: 'x' }), '{"a":1,"b":"x"}');
});

test('numbers that fit in a double keep working as numbers in round trip', () => {
  const src = '{"a":1,"b":0.5,"c":-3}';
  assert.strictEqual(stringify(parse(src)), src);
});
