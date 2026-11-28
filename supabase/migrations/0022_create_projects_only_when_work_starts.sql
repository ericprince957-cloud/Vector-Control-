-- Stop creating delivery projects automatically when a deal is inserted or repriced.
-- A project is now created only by the founder's explicit "Start project" action.
DROP TRIGGER IF EXISTS deals_create_linked_project ON public.deals;
DROP FUNCTION IF EXISTS private.create_project_for_deal();
