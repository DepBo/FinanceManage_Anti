-- Run on a migrated test database. Fixtures are rolled back.
BEGIN;
SET LOCAL ROLE service_role;
DO $test$
DECLARE
  book uuid;
  category uuid;
  token text := gen_random_uuid()::text;
  dashboard jsonb;
  bootstrap jsonb;
  report jsonb;
  today date := (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
BEGIN
  INSERT INTO public.ledgers(display_name) VALUES ('Week test') RETURNING id INTO book;
  INSERT INTO public.device_sessions(ledger_id, device_name, token_hash) VALUES (book, 'test', token);
  INSERT INTO public.categories(ledger_id, name, kind) VALUES (book, 'Lunch', 'expense') RETURNING id INTO category;
  INSERT INTO public.weekly_budgets(ledger_id, week_start, opening_amount)
    VALUES (book, '2026-11-23', 900), (book, '2026-11-30', 500);
  INSERT INTO public.transactions(ledger_id, category_id, type, amount, occurred_on) VALUES
    (book, category, 'expense', 50, '2026-11-29'),
    (book, category, 'expense', 20, '2026-11-30'),
    (book, category, 'expense', 30, '2026-12-05'),
    (book, category, 'expense', 15, '2026-12-06'),
    (book, category, 'expense', 25, '2026-12-12'),
    (book, category, 'expense', 10, '2026-12-13');

  dashboard := public.get_week_summary_rpc(token, '2026-11-30');
  ASSERT dashboard->>'weekStartDay' = '1' AND jsonb_array_length(dashboard->'transactions') = 3;
  UPDATE public.ledgers SET week_start_day = 7 WHERE id = book;
  BEGIN
    PERFORM public.get_week_summary_rpc(token, '2026-11-30');
    RAISE EXCEPTION 'accepted stale Monday';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'INVALID_WEEK_START' THEN RAISE; END IF;
  END;

  dashboard := public.get_week_summary_rpc(token, '2026-12-06');
  bootstrap := public.get_app_bootstrap_rpc(token, '2026-12-06');
  report := public.get_weekly_report_rpc(token, '2026-12-06');
  ASSERT bootstrap->'week' = dashboard AND bootstrap#>>'{me,ledger,weekStartDay}' = '7';
  ASSERT dashboard->>'suggestedCarryOver' = '450' AND dashboard->>'openingAmount' = '0';
  ASSERT dashboard->>'weekEnd' = '2026-12-12' AND jsonb_array_length(dashboard->'transactions') = 2;
  ASSERT dashboard#>>'{transactions,1,occurredOn}' = '2026-12-06';
  ASSERT jsonb_array_length(report->'rows') = 2 AND report->>'weekStartDay' = '7';

  INSERT INTO public.weekly_budgets(ledger_id, week_start, opening_amount)
    VALUES (book, '2026-11-29', 600);
  ASSERT public.get_week_summary_rpc(token, '2026-12-06')->>'suggestedCarryOver' = '500';
  INSERT INTO public.weekly_budgets(ledger_id, week_start, opening_amount)
    VALUES (book, '2026-12-06', 100);
  ASSERT public.get_week_summary_rpc(token, '2026-12-06')->'suggestedCarryOver' = 'null'::jsonb;

  -- The oldest eligible opening is 13 days back. At 14 days, only
  -- transactions from the previous seven days count.
  INSERT INTO public.weekly_budgets(ledger_id, week_start, opening_amount)
    VALUES (book, '2026-12-07', 400);
  ASSERT public.get_week_summary_rpc(token, '2026-12-20')->>'suggestedCarryOver' = '365';
  UPDATE public.ledgers SET week_start_day = 1 WHERE id = book;
  ASSERT public.get_week_summary_rpc(token, '2026-12-21')->'suggestedCarryOver' = 'null'::jsonb;
  INSERT INTO public.categories(ledger_id, name, kind) VALUES (book, 'Pay', 'income') RETURNING id INTO category;
  INSERT INTO public.transactions(ledger_id, category_id, type, amount, occurred_on)
    VALUES (book, category, 'income', 42, '2026-12-14');
  ASSERT public.get_week_summary_rpc(token, '2026-12-21')->>'suggestedCarryOver' = '42';

  FOR day_num IN 1..7 LOOP
    UPDATE public.ledgers SET week_start_day = day_num WHERE id = book;
    bootstrap := public.get_app_bootstrap_rpc(token);
    report := public.get_weekly_report_rpc(token);
    ASSERT bootstrap#>>'{week,weekStart}' = report->>'weekStart';
    ASSERT EXTRACT(ISODOW FROM (report->>'weekStart')::date) = day_num;
    ASSERT today BETWEEN (report->>'weekStart')::date AND (report->>'weekEnd')::date;
  END LOOP;
END;
$test$;
ROLLBACK;
