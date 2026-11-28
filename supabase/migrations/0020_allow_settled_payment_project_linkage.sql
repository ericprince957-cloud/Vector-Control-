-- Keep settled payment values immutable while allowing one safe linkage
-- from a prospect-only payment to its deal and that deal's project.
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

    IF (to_jsonb(NEW) - 'notes' - 'updated_at' - 'deal_id' - 'project_id')
         IS DISTINCT FROM
       (to_jsonb(OLD) - 'notes' - 'updated_at' - 'deal_id' - 'project_id')
       OR (OLD.deal_id IS NOT NULL AND NEW.deal_id IS DISTINCT FROM OLD.deal_id) THEN
      RAISE EXCEPTION 'Settled payment records are immutable. Only an unlinked payment may be attached to its originating deal and project.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
