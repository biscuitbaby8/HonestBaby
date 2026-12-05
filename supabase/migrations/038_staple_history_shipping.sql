-- 日ごとの最安単価に、その出品の送料区分（free / cond / paid）を残す。
-- 「記録上の最安」を送料無料の記録だけで出すため（送料別の安値と比べると、いまの送料無料の最安と食い違う）。
-- 2026-12-05 より前の行は null（区分不明）。
alter table staple_history add column if not exists shipping text;
