"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const trial = require("../src/trials.js");
const audit = require("../src/audit.js");
const {generate, summarize, inspect, toCSV} = require("../experiments/totals.cjs");
const cases = generate();

test("A clean export passes every check in either row order", () => {
  const clean = trial("fixed");
  for (let n=0; n<2; n++) {
    const {detected, blocked} = inspect(clean);
    assert.deepEqual(Object.values(detected), Array(6).fill(false));
    assert.equal(blocked,0);
    clean.target.rows.reverse();
  }
});
test("All 110 perturbations are unique and the audit identifies exactly the changed cells", () => {
  const seen = new Set();
  for (const {take,give,blocked} of cases) {
    const data = trial("fixed");
    const rows = new Map(data.target.rows.map(r => [r.sku + "@" + r.location, r]));
    for (const k of take) rows.get(k).units--;
    for (const k of give) rows.get(k).units++;
    const signature = JSON.stringify([...rows.values()].map(r=>r.units));
    assert(!seen.has(signature));
    seen.add(signature);
    const changed = audit(data).results.filter(r=>r.reasons.length);
    assert.equal(changed.length,blocked);
    assert.equal(changed.length, take.length + give.length);
    for (const c of changed) {
      const k = c.source[0].sku + "@" + c.location;
      assert.deepEqual(c.reasons,["units"]);
      assert.equal(c.delta, Number(give.includes(k)) - Number(take.includes(k)));
      assert.equal(Math.abs(c.delta),1);
    }
  }
  assert.equal(seen.size,110);
});
test("Independent counts from the price groups, product list and depot sizes", () => {
  // 4 rows at one price and 3 other pairs. Equal-price moves = 4*3 + 3*2.
  const n = 10*9, reverseSwaps=5*4;
  assert.deepEqual(summarize(cases), [
    {family:"move",cases:n,units:0,value:n-(4*3+3*2),bySku:n-5*2,byDepot:2*5*5,skuAndDepot:n,byPair:n},
    {family:"swap",cases:reverseSwaps,units:0,value:0,bySku:0,byDepot:0,skuAndDepot:0,byPair:reverseSwaps}
  ]);
});
test("Reproduce the two-colour example and the corrected control", () => {
  const example = trial("fixed");
  const rows = example.target.rows;
  const before = rows.slice(0,4).map(r=>r.units);
  assert.deepEqual(before,[19,7,9,16]);
  for(const [i,d] of [-1,1,1,-1].entries()) rows[i].units+=d;
  assert.deepEqual(rows.slice(0,4).map(r=>r.units),[18,8,10,15]);
  assert.deepEqual(inspect(example), {
    detected:{units:false,value:false,bySku:false,byDepot:false,skuAndDepot:false,byPair:true},blocked:4
  });
  rows.slice(0,4).forEach((r,i)=>r.units=before[i]);
  assert.equal(inspect(example).blocked,0);
});
test("The published CSV is a stable record of the experiment", () => {
  const csv = fs.readFileSync(path.join(__dirname,"..","examples","blind-spots.csv"),"utf8");
  assert.equal(toCSV(cases),csv);
  assert.equal(csv.trimEnd().split("\n").length,111);
  assert.deepEqual(generate(),cases);
});
