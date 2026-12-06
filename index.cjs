'use strict';

/**
 * exact-json — parse JSON without losing numeric literal fidelity.
 *
 *   JSON.parse('{"id":12345678901234567890}').id  →  12345678901234567000
 *   ExactJSON.parse('{"id":12345678901234567890}').id.toString()  →  '12345678901234567890'
 *
 * Numbers that a JavaScript Number cannot represent exactly are returned as
 * NumberLiteral instances instead of Number. Numbers that survive a round trip
 * through Number are returned as plain numbers, exactly like JSON.parse.
 */

/** Matches string literals and number literals in a JSON source text. */
const TOKENS = /"[^"\\]*(?:\\[\s\S][^"\\]*)*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

/** Sentinel written into the intermediate document. Never valid in JSON text. */
const MARKER = '\u0000';

/** How a sentinel-prefixed string appears once JSON.stringify has escaped it. */
const ENCODED_MARKER = '"\\u0000';

class NumberLiteral {
  /** @param {string} text The literal exactly as it appeared in the source. */
  constructor(text) {
    this.text = text;
  }

  toString() {
    return this.text;
  }
}

/** True when the token at `offset` is an object key followed by a colon. */
function isKeyToken(token, offset, source) {
  const after = /[ \t\r\n]*:/y;
  after.lastIndex = offset + token.length;
  return after.test(source);
}

/**
 * Parse JSON text, preserving numeric literals that Number cannot represent.
 * @param {string} source
 * @returns {*}
 */
function parse(source) {
  const data = JSON.parse(source);

  let hasLiteral = false;
  const parts = [];
  let from = 0;

  TOKENS.lastIndex = 0;
  let match;
  while ((match = TOKENS.exec(source)) !== null) {
    const token = match[0];
    const offset = match.index;
    let replacement;

    if (token[0] === '"') {
      // A real string that happens to start with the marker must be escaped
      // once more, so it is not mistaken for an encoded literal.
      if (token.startsWith(ENCODED_MARKER) && !isKeyToken(token, offset, source)) {
        replacement = ENCODED_MARKER + token.slice(1);
      }
    } else if (String(Number(token)) !== token) {
      hasLiteral = true;
      replacement = ENCODED_MARKER + token + '"';
    }

    if (replacement !== undefined) {
      parts.push(source.slice(from, offset), replacement);
      from = TOKENS.lastIndex;
    }
  }

  if (!hasLiteral) return data;

  parts.push(source.slice(from));
  const holder = { value: JSON.parse(parts.join('')) };

  const stack = [holder];
  while (stack.length > 0) {
    const container = stack.pop();
    for (const key of Object.keys(container)) {
      const value = container[key];
      if (typeof value === 'string' && value.startsWith(MARKER)) {
        const text = value.slice(1);
        // Doubled marker means the original string started with the marker.
        container[key] = text.startsWith(MARKER) ? text : new NumberLiteral(text);
      } else if (value !== null && typeof value === 'object') {
        stack.push(value);
      }
    }
  }

  return holder.value;
}

/**
 * Serialize back to JSON text, restoring the original literals.
 * @param {*} data
 * @param {number|string} [space]
 * @returns {string}
 */
function stringify(data, space) {
  let hasMarker = false;

  const encoded = JSON.stringify(data, function (key, value) {
    if (value instanceof NumberLiteral || (typeof value === 'string' && value.startsWith(MARKER))) {
      hasMarker = true;
      return MARKER + String(value);
    }
    return value;
  }, space);

  if (!hasMarker) return encoded;

  return encoded.replace(TOKENS, function (token, offset) {
    if (!token.startsWith(ENCODED_MARKER) || isKeyToken(token, offset, encoded)) return token;
    const text = token.slice(ENCODED_MARKER.length);
    return text.startsWith('\\u0000') ? '"' + text : text.slice(0, -1);
  });
}

/**
 * typeof, except that NumberLiteral reports 'number' and arrays report 'array'.
 * @param {*} value
 * @returns {'null'|'array'|'number'|'string'|'boolean'|'object'|'undefined'}
 */
function typeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (value instanceof NumberLiteral) return 'number';
  return typeof value;
}

exports.parse = parse;
exports.stringify = stringify;
exports.typeOf = typeOf;
exports.NumberLiteral = NumberLiteral;
