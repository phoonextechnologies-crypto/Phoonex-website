-- V26: private role helper and manager read access to sales-agent profiles.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.get_user_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT p.role FROM public.profiles AS p
  WHERE p.id = (SELECT auth.uid()) LIMIT 1;
$$;
REVOKE ALL ON FUNCTION private.get_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_user_role() TO authenticated;

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL TO authenticated
  USING (private.get_user_role() = 'admin')
  WITH CHECK (private.get_user_role() = 'admin');

DROP POLICY IF EXISTS admin_full_access ON public.leads;
CREATE POLICY admin_full_access ON public.leads FOR ALL TO authenticated
  USING (private.get_user_role() = 'admin')
  WITH CHECK (private.get_user_role() = 'admin');

DROP POLICY IF EXISTS manager_read ON public.leads;
CREATE POLICY manager_read ON public.leads FOR SELECT TO authenticated
  USING (private.get_user_role() = 'manager');

DROP POLICY IF EXISTS manager_update ON public.leads;
CREATE POLICY manager_update ON public.leads FOR UPDATE TO authenticated
  USING (private.get_user_role() = 'manager')
  WITH CHECK (private.get_user_role() = 'manager');

DROP POLICY IF EXISTS sales_read ON public.leads;
CREATE POLICY sales_read ON public.leads FOR SELECT TO authenticated
  USING (private.get_user_role() = 'sales_agent' AND assigned_agent = (SELECT auth.uid()));

DROP POLICY IF EXISTS sales_insert ON public.leads;
CREATE POLICY sales_insert ON public.leads FOR INSERT TO authenticated
  WITH CHECK (private.get_user_role() = 'sales_agent' AND assigned_agent = (SELECT auth.uid()));

DROP POLICY IF EXISTS sales_update ON public.leads;
CREATE POLICY sales_update ON public.leads FOR UPDATE TO authenticated
  USING (private.get_user_role() = 'sales_agent' AND assigned_agent = (SELECT auth.uid()))
  WITH CHECK (private.get_user_role() = 'sales_agent' AND assigned_agent = (SELECT auth.uid()));

DROP POLICY IF EXISTS manager_read_sales_agents ON public.profiles;
CREATE POLICY manager_read_sales_agents ON public.profiles FOR SELECT TO authenticated
  USING (private.get_user_role() = 'manager' AND role = 'sales_agent');

REVOKE ALL ON FUNCTION public.get_user_role() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_updated_at() FROM PUBLIC, anon, authenticated;
DROP FUNCTION public.get_user_role();