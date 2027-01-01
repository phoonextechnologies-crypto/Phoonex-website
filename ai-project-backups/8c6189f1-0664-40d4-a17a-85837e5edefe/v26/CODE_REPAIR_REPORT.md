# V26 Repair Report

Replaced service-role database access with per-request user-scoped Supabase clients using the verified bearer token. Added a manager-only sales-agent profile lookup policy. Prior V25 draft and files remain unchanged. Staging migrations and transactional RLS checks were run separately.
