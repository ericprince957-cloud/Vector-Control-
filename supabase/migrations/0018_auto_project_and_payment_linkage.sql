-- Vector Control 0018: every deal owns one automatically-created project.
-- Also attach new payments to the linked project whenever they reference a deal.

CREATE UNIQUE INDEX IF NOT EXISTS projects_one_per_deal_uidx
  ON public.projects (deal_id)
  WHERE deal_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.create_project_for_deal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_client_name text;
BEGIN
  SELECT COALESCE(NULLIF(trim(p.company_name), ''), NEW.title)
    INTO v_client_name
  FROM public.prospects p
  WHERE p.id = NEW.prospect_id;

  IF v_client_name IS NULL OR v_client_name = '' THEN
    v_client_name := NEW.title;
  END IF;

  INSERT INTO public.projects (
    deal_id, prospect_id, client_name, project_name, description,
    contract_value, currency, status, assigned_to, created_by
  )
  VALUES (
    NEW.id, NEW.prospect_id, v_client_name, 'Project — ' || NEW.title,
    COALESCE(NEW.description, ''), NEW.deal_value, NEW.currency,
    'not_started', NEW.assigned_to, NEW.created_by
  )
  ON CONFLICT (deal_id) WHERE deal_id IS NOT NULL
  DO UPDATE SET
    prospect_id = EXCLUDED.prospect_id,
    client_name = EXCLUDED.client_name,
    description = EXCLUDED.description,
    contract_value = EXCLUDED.contract_value,
    currency = EXCLUDED.currency,
    assigned_to = EXCLUDED.assigned_to,
    updated_at = now();

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.create_project_for_deal() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS deals_create_linked_project ON public.deals;
CREATE TRIGGER deals_create_linked_project
AFTER INSERT OR UPDATE OF prospect_id, description, deal_value, currency, assigned_to
ON public.deals
FOR EACH ROW
EXECUTE FUNCTION private.create_project_for_deal();

-- The trusted trigger above creates projects even for staff-created draft deals.
-- Keep ordinary direct project creation restricted to the founder.
CREATE OR REPLACE FUNCTION private.guard_project_terms()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  IF TG_OP = 'DELETE' AND OLD.deal_id IS NOT NULL THEN
    RAISE EXCEPTION 'A project linked to a deal cannot be deleted separately.';
  END IF;

  IF private.is_founder_user() THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Only the founder can create client delivery projects.';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.deal_id IS DISTINCT FROM OLD.deal_id AND OLD.deal_id IS NOT NULL THEN
      RAISE EXCEPTION 'A project created from a deal must remain linked to that deal.';
    END IF;
    IF NEW.contract_value IS DISTINCT FROM OLD.contract_value
       OR NEW.currency IS DISTINCT FROM OLD.currency THEN
      RAISE EXCEPTION 'Only the founder can change project contract terms.';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status IN ('completed','cancelled') THEN
      RAISE EXCEPTION 'Only the founder can close or cancel a project.';
    END IF;
    RETURN NEW;
  END IF;

  RETURN OLD;
END;
$$;

CREATE OR REPLACE FUNCTION private.link_payment_to_deal_project()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.deal_id IS NOT NULL AND NEW.project_id IS NULL THEN
    SELECT pr.id INTO NEW.project_id
    FROM public.projects pr
    WHERE pr.deal_id = NEW.deal_id
    LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.link_payment_to_deal_project() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS payments_link_deal_project ON public.payments;
CREATE TRIGGER payments_link_deal_project
BEFORE INSERT ON public.payments
FOR EACH ROW
EXECUTE FUNCTION private.link_payment_to_deal_project();
