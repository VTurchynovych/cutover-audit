# Folio · Inventory cutover audit

**10 rows. 120 units. £1,552 on both sides. Would you switch stores?**

Six sage notebooks have landed on the coral variant. Both colours cost £18, so the overall inventory value still looks right. Folio compares each mapped store variant at each depot before accepting a trial load.

![North depot. Sage is short by six units and coral is over by six. Both totals are 28.](docs/trial.svg)

### What can the totals miss?

[Every total agrees. Can I pick up ten notebooks?](docs/ten-notebooks.md) A check catches all 90 single moves, then misses every one of 20 paired swaps. Read the experiment or [inspect the full CSV](examples/blind-spots.csv).

### Try it in a minute

[Download the ZIP](https://github.com/VTurchynovych/cutover-audit/archive/refs/heads/main.zip), extract it and open [demo/index.html](demo/index.html) in a browser. Switch between **EN** and **PL**. Try the repeated key, then the corrected trial. The viewer runs offline using the same comparison function as the CLI.

| Trial | Totals | Blocked keys | Decision and reason |
|---|---|---:|---|
| [Colour swap](cases/swap.json) | Match | 2 | **HOLD** · Sage −6, coral +6 at North |
| [Repeated key](cases/duplicate.json) | Match | 2 | **HOLD** · Two rows claim one colour, the other is missing |
| [Time gap](cases/stale.json) | Match | 10 | **HOLD** · The store export is 30 minutes older |
| [Corrected](cases/fixed.json) | Match | 0 | **PASS** · All ten balances agree at the same instant |

[Four results as CSV](examples/outcomes.csv) · [Trial load checklist and input format](docs/cutover.md) · [Independent SQLite comparison](src/verify.sql)

### Run the checks

Node.js 24. No package installation, database server or account required.

```sh
node --test test/audit.test.cjs test/totals.test.cjs
node check.cjs cases/fixed.json
node check.cjs cases/swap.json
```

The last command intentionally exits with **1**. The report goes to standard output as JSON. Exit **0** means the compared balances match, **1** puts a trial on hold and **2** reports invalid input on standard error. The tests use Node's built-in SQLite module and cover all 90 ways to move a unit between the ten keys.

### What gets compared

1. Validate the two mappings and translate source IDs to store IDs. Use the pair of variant and location as the key. Retain every contributing row.
2. Flag missing, extra or repeated keys. Compute a signed difference only for one row on each side at a common cutoff. A blank difference means the comparison would be ambiguous.
3. Check SKU, units, currency and unit value. Sum integer minor units separately for each currency. A unit price change matters even when stock is zero.
4. Save the evidence for review. A passing inventory comparison says nothing about checkout, open orders or unrecorded movements.

The paper shop, exports and amounts are fictional. The tool reads files and never writes to a store. The browser uses the four built-in scenarios. Use the CLI for another file matching the documented contract.
