/* Synthetic paper goods. All identifiers and amounts are fictional. */
(function (root) {
  "use strict";
  const cutoff = "2026-04-15T17:00:00Z";
  const catalog = [
    ["A5-SAGE",    "F-31", "V-031", 1800, 19,  7],
    ["A5-CORAL",   "F-32", "V-032", 1800,  9, 16],
    ["CLIP-BRASS", "F-40", "V-040", 1250,  5, 13],
    ["WRAP-SKY",   "F-55", "V-055",  650, 14,  6],
    ["PEN-INK",    "F-64", "V-064",  900, 11, 20]
  ];
  const places = [["DEP-N", "NORTH"], ["DEP-S", "SOUTH"]];
  const variants = catalog.map(([sku, source, target]) => ({source, target}));
  const locations = places.map(([source, target]) => ({source, target}));
  const left = [], right = [];
  for (const [sku, source, target, minor, north, south] of catalog) {
    for (const [wh, location] of places) {
      const row = {sku, units: location === "NORTH" ? north : south, minor, currency:"GBP"};
      left.push({id:source, location:wh, ...row});
      right.push({id:target, location, ...row});
    }
  }
  function fixture(name = "swap") {
    const file = {
      version:1,
      map:{variants, locations},
      source:{cutoff, rows:left},
      target:{cutoff, rows:right}
    };
    const data = JSON.parse(JSON.stringify(file));
    const r = data.target.rows;
    switch (name) {
      case "swap":
        r[0].units -= 6;
        r[2].units += 6;
        break;
      case "duplicate":
        r[0].units = 14;
        r[2] = {...r[0]};
        break;
      case "stale":
        data.target.cutoff = "2026-04-15T16:30:00Z";
        break;
      case "fixed": break;
      default: throw new Error("Unknown trial");
    }
    return data;
  }
  if (typeof module !== "undefined" && module.exports) module.exports = fixture;
  else root.folioTrial = fixture;
})(globalThis);
