# V25 Targeted Repair Report

V24 is preserved. V25 addresses the code-level issues identified during review.

1. Auth: validates access tokens with Supabase Auth getUser rather than trusting a separate JWT_SECRET.
2. Authorization: sales agents cannot reassign leads; admin/manager assignments must target an existing sales-agent profile.
3. Validation: tests import the production Joi schema rather than copying a separate test-only schema.
4. Testability: createApp accepts injected Auth and database clients; server only listens when run as the entry point.

Status: prepared in the GitHub backup only. It has not yet been written to the private ai-project-drafts Storage bucket or registered as a new ai_project_drafts row. E2B execution is pending.
