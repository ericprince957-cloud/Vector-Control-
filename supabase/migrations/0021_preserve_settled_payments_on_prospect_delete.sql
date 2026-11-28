-- Vector Control 0021: preserve settled payment history when a prospect is deleted.
-- The prospect FK uses ON DELETE SET NULL. Permit only that one-way detach
-- after the parent prospect row is gone; all monetary fields remain immutable.

CREATE OR REPLACE FUNCTION private.guard_settled_payment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status = 'refunded' THEN
    RAISE EXCEPTION 'Do not mark an original payment as refunded. Record a separate successful refund transaction.';
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status IN ('successful', 'refunded') THEN
    IF NEW.prospect_id IS DISTINCT FROM OLD.prospect_id THEN
      IF OLD.prospect_id IS NULL
         OR NEW.prospect_id IS NOT NULL
         OR EXISTS (
           SELECT 1 FROM public.prospects p WHERE p.id = OLD.prospect_id
         ) THEN
        RAISE EXCEPTION 'A settled payment can only be detached from a prospect after that prospect has been deleted.';
      END IF;
    END IF;

    IF NEW.project_id IS DISTINCT FROM OLD.project_id THEN
      IF OLD.project_id IS NOT NULL
         OR NEW.project_id IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM public.projects p
           WHERE p.id = NEW.project_id
             AND p.deal_id = NEW.deal_id
         ) THEN
        RAISE EXCEPTION 'A settled payment can only be linked to the project belonging to its deal.';
      END IF;
    END IF;

    IF (to_jsonb(NEW) - 'notes' - 'updated_at' - 'deal_id' - 'project_id' - 'prospect_id')
         IS DISTINCT FROM
       (to_jsonb(OLD) - 'notes' - 'updated_at' - 'deal_id' - 'project_id' - 'prospect_id')
       OR (OLD.deal_id IS NOT NULL AND NEW.deal_id IS DISTINCT FROM OLD.deal_id) THEN
      RAISE EXCEPTION 'Settled payment records are immutable. Only safe deal/project linkage or prospect detachment after prospect deletion is permitted.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
