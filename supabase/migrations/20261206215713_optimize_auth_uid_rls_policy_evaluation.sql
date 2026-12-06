DO $$
DECLARE
  r record;
  stmt text;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname='public'
      AND tablename IN ('prospects','deals','projects','live_clients','staff_private_messages')
      AND (coalesce(qual,'') LIKE '%auth.uid()%' OR coalesce(with_check,'') LIKE '%auth.uid()%')
  LOOP
    stmt := format('ALTER POLICY %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
    IF r.qual IS NOT NULL THEN
      stmt := stmt || ' USING (' || replace(r.qual, 'auth.uid()', '(select auth.uid())') || ')';
    END IF;
    IF r.with_check IS NOT NULL THEN
      stmt := stmt || ' WITH CHECK (' || replace(r.with_check, 'auth.uid()', '(select auth.uid())') || ')';
    END IF;
    EXECUTE stmt;
  END LOOP;
END $$;
