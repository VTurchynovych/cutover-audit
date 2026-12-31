# Every total agrees. Can I pick up ten notebooks?

A shopper in the north wants ten coral notebooks. The store says ten are available for pickup. There are nine.

Ask the inventory team how many coral notebooks it owns and you get the correct answer, 25. Ask the warehouse team how many notebooks are up north and you get the correct answer again, 28. Reconcile the entire shop down to the last penny and it still balances at £1,552.

How can three good answers produce one broken promise?

![Two colours by depot before and after the swap. Each of the four counts changes by one. Both row totals and both column totals stay the same.](crossed-counts.svg)

The export gave North an extra coral notebook and took away a sage one. South got the opposite adjustment. The mistake disappears each time we add across a row or down a column. It only becomes visible when we ask the shopper’s question. How many *coral notebooks at North*?

## A test that scored perfectly

I started with a fictional shop selling five products at two depots. That gives ten stock records. I took one unit away from a record, added it to another and ran the checks against a clean copy. Ten possible starting points, nine possible destinations. I tried all 90.

A check that compared totals for each product and separately for each depot caught **90 out of 90**. I could ask a coding agent for another hundred variations of that test. Would it learn anything new?

One move has to cross a row, a column or both. So I tried moving two units in opposite directions. Pick two products. Exchange one for the other at North and reverse the exchange at South. There are ten pairs of products and two directions for each pair.

The very same check caught **zero out of 20**.

| What changed enough to raise an alert? | Single moves, out of 90 | Paired swaps, out of 20 |
| --- | ---: | ---: |
| Total units | 0 | 0 |
| Total value | 72 | 0 |
| Count for any product | 80 | 0 |
| Count at any depot | 50 | 0 |
| Either a product total or a depot total | 90 | 0 |
| Count for a specific product at a specific depot | 90 | 20 |

The value check misses 18 single moves because some records share a price. Four records cost £18 per unit, giving 12 directed moves between them. The other three price groups each contain two records. That adds six more.

## What I would change in a review

Before asking an agent for more tests, I would ask it to build the smallest example that passes every current check and still leaves a buyer short. Then I would work that example out on paper. In this case four cells are enough.

I would keep the totals. A discrepancy there is a useful first warning. Before offering pickup, I would also compare the sellable quantity for the exact variant and depot, using snapshots taken at the same time. If either record is missing or repeated, I would hold the affected line for review.

The 110 examples tell us which mistakes these checks can see in this little shop. They tell us nothing about how often a real warehouse makes those mistakes. Even an exact match can be wrong if both systems inherited the same bad count.

## Try it

Run from the [project root](../README.md) with Node.js 24. No store account or external service is involved.

```sh
node experiments/totals.cjs
node --test test/totals.test.cjs
node experiments/totals.cjs --csv
```

[All 110 results](../examples/blind-spots.csv) · [Experiment](../experiments/totals.cjs) · [Control and reproduction checks](../test/totals.test.cjs)

Each CSV row starts from the same corrected export. The `take` and `give` columns name the affected records. A vertical bar separates the two adjustments in a swap. A 1 means that check flagged the change. The final column counts affected records in the full audit. The control test also verifies that a reordered but unchanged export passes all six checks.

*An independent portfolio experiment developed with AI assistance. All orders, stock counts and prices are fictional.*
