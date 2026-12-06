'use strict';
const ExactJSON = require('./index.cjs');

function makeDoc(n, lossy) {
  const rows = [];
  for (let i = 0; i < n; i++) {
    rows.push({
      id: lossy ? String(6000000000000000000n + BigInt(i)) : i,
      name: 'user_' + i,
      score: i % 100,
      active: i % 2 === 0,
    });
  }
  const text = JSON.stringify(rows);
  return lossy ? text.replace(/"id":"(\d+)"/g, '"id":$1') : text;
}

function time(fn, runs) {
  fn(); // warm up
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < runs; i++) fn();
  return Number(process.hrtime.bigint() - t0) / 1e6 / runs;
}

for (const [label, lossy] of [['plain numbers', false], ['lossy big integers', true]]) {
  const text = makeDoc(100000, lossy);
  const mb = (Buffer.byteLength(text) / 1024 / 1024).toFixed(2);
  const a = time(() => JSON.parse(text), 5);
  const b = time(() => ExactJSON.parse(text), 5);
  console.log(
    `${label.padEnd(20)} ${mb} MB  JSON.parse ${a.toFixed(1)} ms | exact-json ${b.toFixed(1)} ms | ${(b / a).toFixed(1)}x`
  );
}
