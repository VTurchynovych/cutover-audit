#!/usr/bin/env node
"use strict";
// Apply every directed one-unit move, then every balanced two-colour/warehouse swap.
const assert = require("node:assert/strict");
const audit = require("../src/audit.js");
const trial = require("../src/trials.js");

const keys = ["units", "value", "bySku", "byDepot", "skuAndDepot", "byPair"];
const base = trial("fixed");
const stock = base.target.rows;
const skus = [...new Set(stock.map(x => x.sku))];
const depots = [...new Set(stock.map(x => x.location))];
const pair = r => r.sku + "@" + r.location;
const index = new Map(stock.map((r, i) => [pair(r), i]));
assert.equal(depots.length, 2);
assert.equal(index.size, skus.length * depots.length);
assert.equal(index.size, stock.length);
assert(stock.every(r => r.units > 0 && r.currency === "GBP"));

function vector(rows, key) {
  const sums = new Map();
  for (const r of rows) sums.set(r[key], (sums.get(r[key]) || 0) + r.units);
  return [...sums].sort(([a],[b]) => a.localeCompare(b));
}
const sum = (rows, amount) => rows.reduce((v,r) => v + r.units * (amount ? r.minor : 1), 0);
function inspect(candidate) {
  const rows = candidate.target.rows;
  const bySku = JSON.stringify(vector(stock,"sku")) !== JSON.stringify(vector(rows,"sku"));
  const byDepot = JSON.stringify(vector(stock,"location")) !== JSON.stringify(vector(rows,"location"));
  const result = audit(candidate);
  const detected = {
    units: sum(rows,false) !== sum(stock,false),
    value: sum(rows,true) !== sum(stock,true),
    bySku, byDepot, skuAndDepot: bySku || byDepot,
    byPair: result.decision === "HOLD"
  };
  return {detected, blocked: result.blocked};
}
function generate() {
  const cases = [];
  function run(family, moves) {
    const candidate = trial("fixed");
    const rows = candidate.target.rows;
    const take = [], give = [];
    for (const [from,to] of moves) {
      rows[from].units--;
      rows[to].units++;
      take.push(pair(rows[from]));
      give.push(pair(rows[to]));
    }
    const {detected,blocked} = inspect(candidate);
    cases.push({family, take, give, detected, blocked});
  }
  for (let a = 0; a < stock.length; a++)
    for (let b = 0; b < stock.length; b++)
      if (a !== b) run("move", [[a,b]]);
  const at = (i,j) => index.get(skus[i] + "@" + depots[j]);
  for (let a = 0; a < skus.length; a++)
    for (let b = a + 1; b < skus.length; b++)
      for (const d of [0,1])
        run("swap", [[at(a,d),at(b,d)], [at(b,1-d),at(a,1-d)]]);
  return cases;
}
function summarize(cases) {
  return ["move","swap"].map(family => {
    const rows = cases.filter(c => c.family === family);
    const counts = Object.fromEntries(keys.map(k => [k, rows.filter(r => r.detected[k]).length]));
    return {family, cases:rows.length, ...counts};
  });
}
function toCSV(cases) {
  const lines = [["family","take","give",...keys,"blocked"].join(",")];
  for (const c of cases)
    lines.push([c.family, c.take.join("|"), c.give.join("|"), ...keys.map(k => Number(c.detected[k])), c.blocked].join(","));
  return lines.join("\n") + "\n";
}
module.exports = {generate, summarize, inspect, toCSV};
if (require.main === module) {
  const rows = generate();
  process.stdout.write(process.argv.includes("--csv") ? toCSV(rows) : JSON.stringify(summarize(rows), null, 2) + "\n");
}
