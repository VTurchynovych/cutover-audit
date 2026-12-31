"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {spawnSync} = require("node:child_process");
const {DatabaseSync} = require("node:sqlite");
const audit = require("../src/audit.js");
const fixture = require("../src/trials.js");
const root=path.join(__dirname,"..");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const trials=["swap","duplicate","stale","fixed"];
const held=report=>report.results.filter(r=>r.reasons.length);
test("The viewer and exported fixtures agree",()=>{
  for (const k of trials) assert.deepEqual(fixture(k),JSON.parse(read("cases/"+k+".json")));
});
test("A balanced transfer still blocks two keys",()=>{
  const r=audit(fixture());
  assert.deepEqual(r.source,{rows:10,units:120,minorByCurrency:{GBP:155200}});
  assert.equal(r.totalsEqual,true);
  assert.equal(r.decision,"HOLD");
  assert.deepEqual(held(r).map(x=>[x.id,x.location,x.delta,x.reasons]),[
    ["V-031","NORTH",-6,["units"]],["V-032","NORTH",6,["units"]]
  ]);
});
test("Two repeated rows can hide a missing key",()=>{
  const a=audit(fixture("duplicate"));
  assert.equal(a.decision,"HOLD");
  assert.equal(a.totalsEqual,true);
  assert.deepEqual(held(a).map(x=>[x.reasons,x.delta]),[[["duplicate_target"],null],[["missing"],null]]);
});
test("Stale snapshots make even equal amounts inconclusive",()=>{
  const r=audit(fixture("stale"));
  assert.equal(r.blocked,10);
  assert.ok(r.results.every(x=>x.delta===null && x.reasons.includes("cutoff")));
});
test("The corrected export has no exceptions",()=>{
  const r=audit(fixture("fixed"));
  assert.deepEqual([r.decision,r.blocked,r.comparedKeys],["PASS",0,10]);
});
test("A duplicate source stays ambiguous even if the total matches",()=>{
  const f=fixture("fixed");
  f.source.rows[0].units=10;
  f.source.rows.push({...f.source.rows[0],units:9});
  assert.deepEqual(held(audit(f))[0].reasons,["duplicate_source"]);
});
test("Dropping all rows in the destination holds every key",()=>{
  const f=fixture("fixed");
  f.target.rows=[];
  const r=audit(f);
  assert.equal(r.decision,"HOLD");
  assert.equal(r.blocked,10);
  assert.ok(r.results.every(x=>x.reasons.includes("missing")));
});
test("Target-only keys are not lost by a left join",()=>{
  const f=fixture("fixed");
  f.target.rows.push({...f.target.rows[0],id:"V-999"});
  const [x]=held(audit(f));
  assert.deepEqual([x.id,x.delta,x.reasons],["V-999",null,["extra"]]);
});
test("A price change at zero stock still matters",()=>{
  const f=fixture("fixed");
  f.source.rows[0].units=f.target.rows[0].units=0;
  f.target.rows[0].minor++;
  const r=audit(f);
  assert.ok(r.totalsEqual);
  assert.deepEqual(held(r)[0].reasons,["price"]);
});
test("Keep unlike currencies separate",()=>{
  const f=fixture("fixed");
  f.target.rows[1].currency="PLN";
  const r=audit(f);
  assert.deepEqual(r.target.minorByCurrency,{GBP:142600,PLN:12600});
  assert.deepEqual(held(r)[0].reasons,["currency"]);
});
test("A SKU change under a stable variant key is visible",()=>{
  const f=fixture("fixed");
  f.target.rows[0].sku="a5-SAGE";
  assert.deepEqual(held(audit(f))[0].reasons,["sku"]);
});
test("Separators inside identifiers cannot glue two keys together",()=>{
  const f=fixture("fixed");
  f.target.rows.push({...f.target.rows[0],id:"x:y",location:"z"}, {...f.target.rows[0],id:"x",location:"y:z"});
  assert.equal(held(audit(f)).length,2);
});
for (const [label,edit,match] of [
  ["missing location mapping",f=>f.map.locations.pop(),/missing a mapping/],
  ["colliding mapping",f=>f.map.variants[1].target="V-031",/one-to-one/],
  ["repeated source mapping",f=>f.map.variants[1].source="F-31",/one-to-one/],
  ["fractional money",f=>f.target.rows[0].minor=1.5,/non-negative integer/],
  ["negative units",f=>f.source.rows[0].units=-1,/non-negative integer/],
  ["textual amounts",f=>f.target.rows[0].minor="1800",/non-negative integer/],
  ["unsafe total",f=>f.source.rows[0].minor=Number.MAX_SAFE_INTEGER,/safe integer/],
  ["impossible date",f=>f.source.cutoff="2026-02-31T02:00:00Z",/cutoff/],
  ["missing time zone",f=>f.source.cutoff="2026-04-15T17:00:00",/cutoff/],
  ["missing SKU",f=>f.target.rows[1].sku="  ",/sku/],
  ["empty source",f=>f.source.rows=[],/source.rows/],
  ["currency spelling",f=>f.source.rows[1].currency="gbp",/currency/],
  ["future format",f=>f.version=2,/version/],
]) test("Invalid file. "+label,()=>{const f=fixture();edit(f);assert.throws(()=>audit(f),match);});
test("Audit is stable across input order and does not edit the file",()=>{
  for (const k of trials) {
    const f=fixture(k), before=JSON.stringify(f), result=audit(f);
    assert.equal(JSON.stringify(f),before);
    f.target.rows.reverse(); f.source.rows.reverse(); f.map.locations.reverse();
    assert.deepEqual(audit(f),result);
  }
});
test("All 90 equal-and-opposite transfers are caught by key",()=>{
  for(let i=0;i<10;i++) for(let j=0;j<10;j++) if(i!==j){
    const f=fixture("fixed"); f.target.rows[i].units--; f.target.rows[j].units++;
    assert.equal(audit(f).blocked,2);
  }
});
test("SQLite independently reconstructs the mapping and quantity deltas",()=>{
  const db=new DatabaseSync(":memory:");
  try {
    const statement=db.prepare(read("src/verify.sql"));
    const extra=fixture("fixed");
    extra.target.rows[0].id="UNLISTED";
    for (const f of [...trials.map(f=>fixture(f)),extra]){
      const actual=statement.all({trial:JSON.stringify(f)}).map(r=>({...r}));
      const expected=audit(f).results.map(r=>({id:r.id,location:r.location,source_rows:r.source.length,target_rows:r.target.length,delta:r.delta}));
      assert.deepEqual(actual,expected);
    }
  } finally {db.close();}
});
test("Command line distinguishes a hold from input errors",()=>{
  for(const [name,status] of [["cases/swap.json",1],["cases/fixed.json",0],["cases/stale.json",1],["src/verify.sql",2]]) {
    const p=spawnSync(process.execPath,["check.cjs",name],{cwd:root,encoding:"utf8"});
    assert.equal(p.status,status,p.stderr);
    if(status===2){ assert.equal(p.stdout,"");assert.match(p.stderr,/Invalid trial/);}
    else assert.equal(JSON.parse(p.stdout).decision,status?"HOLD":"PASS");
  }
});
test("The short CSV lists the actual result of each exported trial",()=>{
  const header = "trial,rows,units,GBP_minor,totals_equal,same_cutoff,blocked,decision";
  const expected = trials.map(name=>{
    const report = audit(JSON.parse(read("cases/"+name+".json")));
    const {rows, units, minorByCurrency} = report.source;
    return [name, rows, units, minorByCurrency.GBP, report.totalsEqual,
      report.sameCutoff, report.blocked, report.decision].join(",");
  });
  assert.deepEqual(read("examples/outcomes.csv").trimEnd().split(/\r?\n/),[header,...expected]);
});
test("A duplicate source and an unmatched target remain distinct",()=>{
  const f=fixture("fixed");
  f.source.rows[0].units=0;
  f.source.rows.push({...f.source.rows[0],units:19});
  f.target.rows.push({...f.target.rows[0],location:"EXTRA",units:0});
  const result=audit(f);
  assert.equal(result.totalsEqual,true);
  assert.deepEqual(held(result).map(x=>x.reasons),[["extra"],["duplicate_source"]]);
});
test("Multiple currencies stay stable when row order changes",()=>{
  const f=fixture("fixed");
  f.source.rows[4].currency=f.target.rows[4].currency="EUR";
  f.target.rows.reverse();
  const r=audit(f);
  assert.equal(r.decision,"PASS");
  assert.deepEqual(r.source.minorByCurrency,{EUR:6250,GBP:148950});
});
