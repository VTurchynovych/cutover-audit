# Trial load checklist

**Scope.** Five paper products, two depots, one approved mapping. Compare sellable on-hand units and unit values. This exercise reads two snapshots without connecting to a store. All examples are fictional.

## 1. Agree on the boundary

- Ask the inventory owner which quantity the store should receive. Keep reservations, quarantined goods and backorders out of a comparison of sellable stock unless both systems include them on the same basis.
- Save the approved source-to-target variant and location pairs, reference time in UTC, export IDs, money scale and valuation basis. Agree who can pause the cutover. Keep an untouched source export.
- Compare complete extracts of the same scope. Include zero-stock rows. A missing row and an explicit zero are different evidence.
- Check the mapping independently against product and depot records. A shared error on both sides can pass this audit.

## 2. Run the trial against a disposable store copy

Run `node check.cjs cases/swap.json` in the project directory. Keep the report and the exit code with that trial. Inspect the target counts in [the SQL cross-check](../src/verify.sql) after input validation. The SQL query checks quantities, key coverage and multiplicity only.

| Finding | What to keep | Next step |
|---|---|---|
| Two opposite differences | Both variant IDs, depot and original lines | Inspect the transform that assigns quantities. Rebuild both rows. |
| Duplicate and missing key | Every raw row and the import log | Trace the first repeated ID. Restore the missing colour. Avoid blindly deduplicating. |
| Unequal cutoffs | Timestamps and movement log | Take fresh snapshots at one agreed boundary or reconstruct it from verified events. |
| Price or currency mismatch | Unit price, scale and currency from each side | Check the price book and tax basis, including zero-stock items. |
| Malformed input | Original file and diagnostic | Repair the export contract before comparing quantities. |

Recreate the trial from a clean baseline after a failed import. Run it twice on fresh copies. Compare the reports to detect dependence on row order or residual state. Replaying a write into an already populated store could double stock.

## 3. Decide and retain a way back

Stop on an invalid file, unexplained exception or a difference in totals. A clean report clears only the fields in this comparison. Ask the owner to check the storefront, orders placed during the switch, reservations, payment and fulfilment flows before approving a cutover.

Keep the previous system available, record the last processed event and agree on a rollback trigger in advance. If the switch fails, pause incoming writes using the agreed procedure, preserve new orders and movement IDs and restore the known-good route. Reconcile intervening events exactly once before reopening. This tool cannot pause, restore, replay or approve a live store.

## Input contract

Use [fixed.json](../cases/fixed.json) as a template. A file has `version: 1`, `map.variants`, `map.locations`, and `source` and `target` snapshots. Each mapping is an array of one-to-one pairs named `source` and `target`. The two sides use their own identifiers. Key equality is case-sensitive.

| Field | Rule |
|---|---|
| cutoff | Valid UTC instant at whole seconds, such as `2026-04-15T17:00:00Z`. No local offsets. |
| id, location, sku | 1–96 ASCII characters. Start with a letter or digit. Later characters may also include `_ . : / -`. |
| units, minor | Non-negative safe integers for quantity and unit value in minor currency units. Combined totals must also be safe integers. No decimal parsing. |
| currency | Three capital letters. The operator validates the currency and money scale. No exchange rate conversion. |

Each array is capped at 100,000 entries. The source must have at least one row. An empty destination holds every source key. The CLI accepts a regular UTF-8 JSON file up to 16 MiB. Generate it with a serializer that emits unique object fields. Keep extracts outside the repository. This format assumes one inventory balance per variant and location. Lots, bundles and many-to-one migrations require a different model.
