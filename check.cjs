#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const audit = require("./src/audit.js");
const args = process.argv.slice(2);
if (args.length > 1 || args.includes("--help")) {
  console.error("node check.cjs [trial.json]     0 pass / 1 hold / 2 invalid");
  process.exitCode = args.length>1 ? 2 : 0;
} else {
  try {
    const file = args[0] || path.join(__dirname, "cases/swap.json");
    const stat=fs.statSync(file);
    if (!stat.isFile() || stat.size > 16*1024*1024) throw Error("Use a regular JSON file up to 16 MiB");
    const data = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/,""));
    const report = audit(data);
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.decision === "PASS" ? 0 : 1;
  } catch(error) {
    console.error("Invalid trial. " + error.message);
    process.exitCode = 2;
  }
}
