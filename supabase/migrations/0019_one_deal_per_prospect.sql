-- A prospect can produce at most one deal.
-- This makes the Converted action safe against repeated or concurrent clicks.
CREATE UNIQUE INDEX IF NOT EXISTS deals_one_per_prospect_uidx
  ON public.deals (prospect_id)
  WHERE prospect_id IS NOT NULL;
