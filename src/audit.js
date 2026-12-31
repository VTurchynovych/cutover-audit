/* One comparison engine for the command line and the offline viewer. */
(function (root) {
  "use strict";
  const check = (v, message) => {if (!v) throw new Error(message);};
  const keyOf = (id, location) => JSON.stringify([id, location]);
  const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  function code(s, path) {
    check(typeof s === "string" && s.length <= 96 && /^[A-Za-z0-9][A-Za-z0-9_.:/-]*$/.test(s),
          path + " must be a non-empty identifier");
  }
  function rowsOf(array, path, empty = false) {
    check(Array.isArray(array) && (array.length > 0 || empty) && array.length <= 100000,
          path + " must be a bounded array" + (empty ? "" : " with at least one entry"));
    return array;
  }
  function mapping(pairs, path) {
    const left = new Map(), right = new Set();
    for (const [i, pair] of rowsOf(pairs, path).entries()) {
      code(pair?.source, path+"["+i+"].source");
      code(pair?.target, path+"["+i+"].target");
      check(!left.has(pair.source) && !right.has(pair.target), path+" must be one-to-one");
      left.set(pair.source, pair.target);
      right.add(pair.target);
    }
    return left;
  }
  function validTime(s) {
    if (typeof s !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)) return false;
    const time = Date.parse(s);
    return Number.isFinite(time) && new Date(time).toISOString() === s.slice(0,19)+".000Z";
  }
  function sum(a,b) {
    const result = a+b;
    check(Number.isSafeInteger(result), "Total out of safe integer range");
    return result;
  }
  function read(table, name, maps) {
    check(validTime(table?.cutoff), name+".cutoff must be UTC, at whole seconds");
    const groups = new Map(), amounts = new Map();
    let units = 0;
    const rows = rowsOf(table.rows, name+".rows", name==="target");
    for (const [i,r] of rows.entries()) {
      const path = name+".rows["+i+"]";
      for (const f of ["sku","id","location"]) code(r?.[f],path+"."+f);
      check(typeof r.currency==="string" && /^[A-Z]{3}$/.test(r.currency),path+".currency");
      for (const f of ["units","minor"])
        check(Number.isSafeInteger(r[f]) && r[f]>=0, path+"."+f+" must be a non-negative integer");
      const id = maps ? maps.variants.get(r.id) : r.id;
      const location = maps ? maps.locations.get(r.location) : r.location;
      check(id && location, path+" is missing a mapping");
      const key = keyOf(id,location);
      if (!groups.has(key)) groups.set(key,[]);
      groups.get(key).push({sku:r.sku,units:r.units,minor:r.minor,currency:r.currency});
      units = sum(units,r.units);
      amounts.set(r.currency,sum(amounts.get(r.currency)||0,r.units*r.minor));
    }
    const totals = {rows:rows.length,units,minorByCurrency:
      Object.fromEntries([...amounts.entries()].sort(([a],[b])=>cmp(a,b)))};
    return {groups,totals};
  }
  function audit(file) {
    check(file?.version === 1, "Expected version 1");
    const maps = {
      variants:mapping(file.map?.variants,"map.variants"),
      locations:mapping(file.map?.locations,"map.locations")
    };
    const left = read(file.source, "source", maps);
    const right = read(file.target, "target", null);
    const sameCutoff = file.source.cutoff === file.target.cutoff;
    const totalsEqual = JSON.stringify(left.totals) === JSON.stringify(right.totals);
    const keys = new Set([...left.groups.keys(), ...right.groups.keys()]);
    const results=[];
    const sortGroup = items => (items||[]).slice().sort((a,b)=>cmp(JSON.stringify(a),JSON.stringify(b)));
    for (const key of [...keys].sort(cmp)) {
      const [id,location]=JSON.parse(key);
      const source=sortGroup(left.groups.get(key)), target=sortGroup(right.groups.get(key));
      const reasons=[];
      if (!source.length) reasons.push("extra");
      if (!target.length) reasons.push("missing");
      if (source.length>1) reasons.push("duplicate_source");
      if (target.length>1) reasons.push("duplicate_target");
      let delta=null;
      if (!reasons.length && sameCutoff) {
        const [a]=source, [b]=target;
        for (const f of ["sku","units","currency"]) if (a[f]!==b[f]) reasons.push(f);
        if (a.currency===b.currency && a.minor!==b.minor) reasons.push("price");
        delta=b.units-a.units;
      }
      if (!sameCutoff) reasons.push("cutoff");
      results.push({id, location, source, target, delta, reasons});
    }
    const blocked=results.filter(item=>item.reasons.length).length;
    return {
      decision:blocked||!totalsEqual ? "HOLD" : "PASS",
      sameCutoff,totalsEqual,source:left.totals,target:right.totals,
      comparedKeys:keys.size, blocked, results
    };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = audit;
  else root.folioAudit = audit;
})(globalThis);
