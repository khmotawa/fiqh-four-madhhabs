-- Fix trigger auditing across tables with different shapes.
-- The previous CASE referred to NEW.issue_id for public.issues, which lacks that column.
create or replace function public.fiqh_write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_new jsonb;
  v_old jsonb;
  v_issue_key text;
  v_opinion_id bigint;
begin
  if TG_OP <> 'DELETE' then v_new := to_jsonb(NEW); end if;
  if TG_OP <> 'INSERT' then v_old := to_jsonb(OLD); end if;

  if TG_TABLE_NAME = 'issues' then
    v_issue_key := coalesce(v_new ->> 'id', v_old ->> 'id');
  elsif TG_TABLE_NAME in ('madhhab_opinions', 'issue_citations') then
    v_issue_key := coalesce(v_new ->> 'issue_id', v_old ->> 'issue_id');
  elsif TG_TABLE_NAME = 'opinion_variants' then
    v_opinion_id := coalesce(v_new ->> 'opinion_id', v_old ->> 'opinion_id')::bigint;
    select mo.issue_id into v_issue_key
      from public.madhhab_opinions mo where mo.id = v_opinion_id;
  end if;

  insert into public.issue_audit(issue_id, table_name, action, old_value, new_value, actor)
  values (v_issue_key, TG_TABLE_NAME, TG_OP, v_old, v_new, auth.uid());

  if TG_OP = 'DELETE' then return OLD; end if;
  return NEW;
end;
$$;