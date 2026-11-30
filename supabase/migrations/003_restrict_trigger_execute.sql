-- Trigger functions must not be directly callable by anon or authenticated API clients.
-- PostgreSQL triggers invoke these functions through the trigger context, not via EXECUTE grants.
revoke all on function public.fiqh_guard_issue_update() from public, anon, authenticated;
revoke all on function public.fiqh_guard_issue_dependency() from public, anon, authenticated;
revoke all on function public.fiqh_write_audit() from public, anon, authenticated;