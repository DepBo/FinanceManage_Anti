-- Run against a migrated test database with psql -v ON_ERROR_STOP=1.
BEGIN;
SET LOCAL ROLE service_role;
DO $test$
DECLARE
  book uuid;
  other_book uuid;
  other_goal uuid;
  pig uuid;
  general uuid;
  custom uuid;
  food uuid;
  token text := gen_random_uuid()::text;
  result jsonb;
  tx uuid;
BEGIN
  ASSERT NOT has_function_privilege('anon','public.get_savings_goals_rpc(text)','execute');
  ASSERT NOT has_function_privilege('authenticated','public.transfer_savings_rpc(text,uuid,text,bigint,date,text,boolean)','execute');
  ASSERT NOT has_function_privilege('service_role','public._ledger_savings_summary(uuid)','execute');
  INSERT INTO public.ledgers(display_name) VALUES ('Savings') RETURNING id INTO book;
  INSERT INTO public.ledgers(display_name) VALUES ('Other') RETURNING id INTO other_book;
  SELECT id INTO other_goal FROM public.savings_goals WHERE ledger_id = other_book;
  INSERT INTO public.device_sessions(ledger_id,device_name,token_hash) VALUES (book,'test',token);
  INSERT INTO public.categories(ledger_id,name,kind) VALUES (book,'Food','expense') RETURNING id INTO food;
  INSERT INTO public.categories(ledger_id,name,kind) VALUES (book,'Other','income');
  SELECT id INTO pig FROM public.categories WHERE ledger_id = book AND system_key = 'piggy_bank';
  SELECT id INTO general FROM public.savings_goals WHERE ledger_id = book AND is_default;
  ASSERT pig IS NOT NULL AND general IS NOT NULL;
  PERFORM public.ensure_piggy_bank_setup(book);
  ASSERT jsonb_array_length(public.get_savings_goals_rpc(token)->'goals') = 1;
  result := public.create_transaction_rpc(token,'expense',50,pig,current_date,NULL);
  ASSERT result->>'savingsGoalId' = general::text;
  ASSERT result#>>'{category,systemKey}' = 'piggy_bank';
  tx := (result->>'id')::uuid;
  UPDATE public.transactions SET amount = 80 WHERE id = tx;
  ASSERT public.get_savings_goals_rpc(token)->>'totalSaved' = '80';
  UPDATE public.transactions SET category_id = food WHERE id = tx;
  ASSERT (SELECT savings_goal_id IS NULL FROM public.transactions WHERE id = tx);
  UPDATE public.transactions SET category_id = pig WHERE id = tx;
  ASSERT public.get_savings_goals_rpc(token)->>'totalSaved' = '80';
  DELETE FROM public.transactions WHERE id = tx;
  ASSERT public.get_savings_goals_rpc(token)->>'totalSaved' = '0';

  result := public.save_savings_goal_rpc(token,NULL,'{"title":"Trip","targetAmount":200}');
  custom := (result->>'id')::uuid;
  result := public.transfer_savings_rpc(token,custom,'expense',150,current_date,NULL,false);
  ASSERT result#>>'{summary,goals,1,progressPercent}' = '75';
  tx := (result#>>'{transaction,id}')::uuid;
  BEGIN
    PERFORM public.transfer_savings_rpc(token,custom,'income',151,current_date,NULL,true);
    RAISE EXCEPTION 'accepted overdraft';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'INSUFFICIENT_SAVINGS' THEN RAISE; END IF;
  END;
  result := public.transfer_savings_rpc(token,custom,'income',100,current_date,NULL,true);
  ASSERT result#>>'{summary,totalSaved}' = '50' AND result#>>'{summary,goals,1,status}' = 'completed';
  ASSERT result#>>'{summary,goals,1,txCount}' = '2';
  ASSERT public.get_app_bootstrap_rpc(token)->'savingsGoals' = result->'summary';
  DELETE FROM public.transactions WHERE id = tx;
  ASSERT public.get_savings_goals_rpc(token)->>'totalSaved' = '0';
  result := public.save_savings_goal_rpc(token,custom,'{"status":"archived"}');
  ASSERT jsonb_array_length(result#>'{summary,goals}') = 1;
  FOREACH custom IN ARRAY ARRAY[custom,other_goal] LOOP
    BEGIN
      PERFORM public.create_transaction_rpc(token,'expense',1,pig,current_date,NULL,custom);
      RAISE EXCEPTION 'accepted unavailable goal';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'SAVINGS_GOAL_NOT_FOUND' THEN RAISE; END IF;
    END;
  END LOOP;
  BEGIN
    PERFORM public.save_savings_goal_rpc(token,general,'{"status":"archived"}');
    RAISE EXCEPTION 'archived default';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'CANNOT_MODIFY_DEFAULT_GOAL' THEN RAISE; END IF;
  END;
END;
$test$;
ROLLBACK;
