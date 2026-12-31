-- Independent count check using SQLite 3.39+ and one JSON parameter.
-- For validated trial files with an approved one-to-one mapping.
-- Amounts and currencies stay in the application audit.
WITH
variant AS (
  SELECT value->>'source' AS old, value->>'target' AS new
  FROM json_each(:trial, '$.map.variants')
),
depot AS (
  SELECT value->>'source' AS old, value->>'target' AS new
  FROM json_each(:trial, '$.map.locations')
),
src AS (
  SELECT v.new AS id, d.new AS location,
         count(*) AS n, sum(value->>'units') AS qty
  FROM json_each(:trial, '$.source.rows')
  JOIN variant AS v ON v.old = value->>'id'
  JOIN depot AS d ON d.old = value->>'location'
  GROUP BY v.new, d.new
),
dst AS (
  SELECT value->>'id' AS id, value->>'location' AS location,
         count(*) AS n, sum(value->>'units') AS qty
  FROM json_each(:trial, '$.target.rows')
  GROUP BY value->>'id', value->>'location'
)
SELECT coalesce(s.id,t.id) AS id, coalesce(s.location,t.location) AS location,
       ifnull(s.n,0) AS source_rows, ifnull(t.n,0) AS target_rows,
       CASE WHEN s.n=1 AND t.n=1
                 AND json_extract(:trial,'$.source.cutoff') =
                     json_extract(:trial,'$.target.cutoff')
            THEN t.qty-s.qty END AS delta
FROM src AS s
FULL OUTER JOIN dst AS t ON s.id=t.id AND s.location=t.location
ORDER BY 1, 2;
