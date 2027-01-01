# V26 Code Review

- Supabase Auth validates each bearer token using getUser().
- All data queries use a per-request Supabase client carrying the caller token; RLS is not bypassed.
- The service-role key is not required by the API runtime.
- Admin, manager and sales-agent permissions are enforced by RLS plus route checks.
- Sales agents cannot assign or transfer leads to another agent.
- Managers can read sales-agent profiles for assignment and update leads.
- Public lead intake is restricted by RLS to status=new and assigned_agent=NULL; production still needs rate limiting and abuse protection.
- Automated tests use mocked Auth/client dependencies. Real Auth sign-in and deployment remain separate integration gates.
