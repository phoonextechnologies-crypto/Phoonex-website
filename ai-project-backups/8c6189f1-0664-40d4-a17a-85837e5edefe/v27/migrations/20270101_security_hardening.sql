-- V25: tighten role lookup and row-level write checks.
-- Apply only to the standalone customer project after reviewing its deployment configuration.

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.role
  FROM public.profiles AS p
  WHERE p.id = (SELECT auth.uid())
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_user_role() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO authenticated;

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles
  FOR ALL TO authenticated
  USING (public.get_user_role() = 'admin')
  WITH CHECK (public.get_user_role() = 'admin');

DROP POLICY IF EXISTS admin_full_access ON public.leads;
CREATE POLICY admin_full_access ON public.leads
  FOR ALL TO authenticated
  USING (public.get_user_role() = 'admin')
  WITH CHECK (public.get_user_role() = 'admin');

DROP POLICY IF EXISTS manager_read ON public.leads;
CREATE POLICY manager_read ON public.leads
  FOR SELECT TO authenticated
  USING (public.get_user_role() = 'manager');

DROP POLICY IF EXISTS manager_update ON public.leads;
CREATE POLICY manager_update ON public.leads
  FOR UPDATE TO authenticated
  USING (public.get_user_role() = 'manager')
  WITH CHECK (public.get_user_role() = 'manager');

DROP POLICY IF EXISTS sales_read ON public.leads;
CREATE POLICY sales_read ON public.leads
  FOR SELECT TO authenticated
  USING (
    public.get_user_role() = 'sales_agent'
    AND assigned_agent = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS sales_insert ON public.leads;
CREATE POLICY sales_insert ON public.leads
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_user_role() = 'sales_agent'
    AND assigned_agent = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS sales_update ON public.leads;
CREATE POLICY sales_update ON public.leads
  FOR UPDATE TO authenticated
  USING (
    public.get_user_role() = 'sales_agent'
    AND assigned_agent = (SELECT auth.uid())
  )
  WITH CHECK (
    public.get_user_role() = 'sales_agent'
    AND assigned_agent = (SELECT auth.uid())
  );
