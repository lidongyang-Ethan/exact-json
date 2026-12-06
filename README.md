# exact-json

Parse JSON without losing numeric literals.

```js
JSON.parse('{"id":12345678901234567890}').id
// 12345678901234567000        ← the digits are gone

ExactJSON.parse('{"id":12345678901234567890}').id
// 12345678901234567890        ← kept as text
```

Snowflake IDs, financial amounts, and any integer above `Number.MAX_SAFE_INTEGER` are silently corrupted by `JSON.parse`. `1.0` becomes `1`, and `1e21` becomes `1e+21`. This library keeps every literal exactly as it appeared.

## Install

```sh
npm install exact-json
```

Or copy `index.cjs` into your project — it has no dependencies.

## Usage

```js
const ExactJSON = require('exact-json');
// or: import ExactJSON from 'exact-json';

const data = ExactJSON.parse(source);
ExactJSON.stringify(data) === source;  // true, when formatting matches
```

### What you get back

Numbers that survive a round trip through a JavaScript `Number` are returned as plain numbers, exactly like `JSON.parse`:

```js
ExactJSON.parse('{"a":42,"b":0.5}');  // { a: 42, b: 0.5 }
```

Numbers that do **not** survive are returned as `NumberLiteral` instances:

```js
const v = ExactJSON.parse('{"id":12345678901234567890}').id;

String(v);                 // '12345678901234567890'
ExactJSON.typeOf(v);       // 'number'
v instanceof ExactJSON.NumberLiteral;  // true
```

`NumberLiteral` has a `toString()` and nothing else — deliberately. There is no `valueOf()`, because `v + 1` silently losing precision is exactly the bug this library exists to prevent.

### Helpers

| Function | Purpose |
|---|---|
| `parse(text)` | Like `JSON.parse`, but lossless |
| `stringify(value, space)` | Like `JSON.stringify`, restores original literals |
| `typeOf(value)` | `typeof`, except arrays report `'array'` and `NumberLiteral` reports `'number'` |

## Cost

The parser scans the source text once to find literals that need protecting, so it is slower than the native parser. Measured on Node 22, 100,000 records:

| Document | Size | `JSON.parse` | `exact-json` | Ratio |
|---|---|---|---|---|
| Plain numbers | 5.55 MB | 25.9 ms | 76.6 ms | 3.0× |
| Lossy big integers | 6.89 MB | 39.9 ms | 197.3 ms | 5.0× |

Run `npm run bench` to reproduce on your machine.

**Use the native parser unless you actually need precision.** Once a digit is lost there is no way to recover it, so the decision has to be made at parse time.

## When this is worth it

- IDs from Postgres `bigint`, Twitter/X snowflakes, Discord, or any 64-bit identifier
- Currency amounts where `0.1 + 0.2` must not become `0.30000000000000004`
- Configuration or fixtures where `1.0` and `1` mean different things (version strings, schema defaults)

## When it is not

- You never handle integers above 2^53 and don't care about formatting
- You need maximum parse speed on very large documents
- You only read the JSON as text

## How it works

1. `JSON.parse` runs first, so malformed input throws the same `SyntaxError` you would expect.
2. A single regex pass finds string and number tokens. Any number token where `String(Number(token)) !== token` is a candidate — that comparison catches precision loss, trailing zeros, and exponent formatting in one test.
3. Candidates are rewritten into sentinel strings, the text is parsed again, and a stack walk converts the sentinels back into `NumberLiteral` values.
4. If nothing needed protecting, the first parse result is returned and no second pass happens.

`stringify` reverses the process with the same sentinel trick, so a `NumberLiteral` never has to implement `toJSON`.

## Tests

```sh
npm test
```

17 cases covering big integers, trailing zeros, exponents, negative zero, NUL characters inside strings, keys that look like numbers, nested structures, unicode, invalid input, and round-trip equality.

## Related

- [lossless-json](https://github.com/josdejong/lossless-json) — mature, feature-rich, API for explicitly working with lossless numbers
- [json-bigint](https://github.com/sidorares/json-bigint) — focused on BigInt support, with configurable tradeoffs

`exact-json` aims to be the small one: no dependencies, one file to read, preserves the literal rather than converting it.

## License

MIT
