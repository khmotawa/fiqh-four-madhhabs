-- موسوعة فقه المذاهب الأربعة | Private-first schema | PostgreSQL / Supabase
-- Run once in Supabase SQL Editor. No public anonymous access in this phase.
create table if not exists public.app_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','editor','reviewer','reader')),
  created_at timestamptz not null default now()
);

-- SECURITY DEFINER functions are owned by SQL editor role; schema-qualified, fixed search_path.
create or replace function public.is_fiqh_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_members m where m.user_id = (select auth.uid()));
$$;
create or replace function public.can_fiqh_edit() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_members m
    where m.user_id = (select auth.uid()) and m.role in ('owner','editor'));
$$;
create or replace function public.can_fiqh_review() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_members m
    where m.user_id = (select auth.uid()) and m.role in ('owner','reviewer'));
$$;
revoke all on function public.is_fiqh_member() from public;
revoke all on function public.can_fiqh_edit() from public;
revoke all on function public.can_fiqh_review() from public;
grant execute on function public.is_fiqh_member(), public.can_fiqh_edit(), public.can_fiqh_review() to authenticated;

create table if not exists public.books (
  id text primary key,
  title text not null,
  topic_group text,
  sort_order integer not null default 0
);
create table if not exists public.chapters (
  id text primary key,
  book_id text not null references public.books(id) on delete restrict,
  title text not null,
  sort_order integer not null default 0
);
create index if not exists chapters_book_order_idx on public.chapters (book_id, sort_order);

create table if not exists public.issues (
  id text primary key check (id ~ '^FQ-[0-9]{3}-[0-9]{3}-[0-9]{3,}$'),
  chapter_id text not null references public.chapters(id) on delete restrict,
  title text not null,
  kind text not null check (kind in ('agreement','dispute')),
  intro text not null default '',
  summary text not null default '',
  other_opinions text not null default '',
  conclusion text not null default '',
  constraints text not null default '',
  original_status text not null default '',
  original_payload jsonb not null default '{}'::jsonb,
  review_status text not null default 'needs_review'
    check (review_status in ('draft','needs_review','in_review','approved','published')),
  published boolean not null default false,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id),
  constraint published_only_after_review check (published = (review_status = 'published')),
  constraint issue_id_matches_chapter check (left(id, 10) = chapter_id)
);
create index if not exists issues_chapter_id_idx on public.issues (chapter_id, id);
create index if not exists issues_review_idx on public.issues (review_status, id);
create index if not exists issues_title_search_idx on public.issues (lower(title) text_pattern_ops);

create table if not exists public.madhhab_opinions (
  id bigint generated always as identity primary key,
  issue_id text not null references public.issues(id) on delete cascade,
  madhhab text not null check (madhhab in ('الحنفية','المالكية','الشافعية','الحنابلة')),
  content text not null default '',
  original_key text,
  unique(issue_id, madhhab)
);
create index if not exists opinions_issue_idx on public.madhhab_opinions (issue_id);

-- Future individually verified variants; importer does NOT infer variants from prose.
create table if not exists public.opinion_variants (
  id bigint generated always as identity primary key,
  opinion_id bigint not null references public.madhhab_opinions(id) on delete cascade,
  statement text not null,
  attribution text not null default '',
  qualification text not null default '',
  is_muatamad boolean,
  review_status text not null default 'needs_review',
  sort_order integer not null default 0
);

create table if not exists public.issue_citations (
  id bigint generated always as identity primary key,
  issue_id text not null references public.issues(id) on delete cascade,
  source_order integer not null,
  label text not null default '',
  url text not null check (url ~ '^https?://'),
  original_reference jsonb not null default '{}'::jsonb,
  unique (issue_id, source_order)
);
create index if not exists citations_issue_idx on public.issue_citations(issue_id);

create table if not exists public.issue_audit (
  id bigint generated always as identity primary key,
  issue_id text,
  table_name text not null,
  action text not null,
  old_value jsonb,
  new_value jsonb,
  actor uuid,
  changed_at timestamptz not null default now()
);
create index if not exists audit_issue_date_idx on public.issue_audit (issue_id, changed_at desc);

create table if not exists public.issue_reviews (
  id bigint generated always as identity primary key,
  issue_id text not null references public.issues(id) on delete restrict,
  status text not null,
  note text not null default '',
  reviewer uuid references auth.users(id),
  reviewed_at timestamptz not null default now()
);

create or replace function public.fiqh_guard_issue_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.id is distinct from old.id then
    raise exception 'ID is permanent';
  end if;
  if old.review_status in ('approved', 'published') and (
    row(new.chapter_id,new.title,new.kind,new.intro,new.summary,new.other_opinions,new.conclusion,new.constraints,new.original_status,new.original_payload)
    is distinct from row(old.chapter_id,old.title,old.kind,old.intro,old.summary,old.other_opinions,old.conclusion,old.constraints,old.original_status,old.original_payload)
  ) then
    raise exception 'Return issue to needs_review before changing approved content';
  end if;
  if row(new.chapter_id,new.title,new.kind,new.intro,new.summary,new.other_opinions,new.conclusion,new.constraints,new.original_status,new.original_payload)
     is distinct from row(old.chapter_id,old.title,old.kind,old.intro,old.summary,old.other_opinions,old.conclusion,old.constraints,old.original_status,old.original_payload)
     and not public.can_fiqh_edit() then
    raise exception 'Content updates require editor or owner';
  end if;
  if new.review_status is distinct from old.review_status
     or new.published is distinct from old.published
     or new.reviewed_at is distinct from old.reviewed_at
     or new.reviewed_by is distinct from old.reviewed_by then
    if not public.can_fiqh_review() then
      raise exception 'Only reviewer or owner can change review state';
    end if;
  end if;
  if new.review_status = 'published' and old.review_status <> 'approved' then
    raise exception 'Issue must be approved before publishing';
  end if;
  if new.review_status = 'published' and not public.can_fiqh_review() then
    raise exception 'Publishing requires reviewer or owner';
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;
drop trigger if exists issues_guard_update on public.issues;
create trigger issues_guard_update before update on public.issues
  for each row execute function public.fiqh_guard_issue_update();

-- Protect approved/published issues from unreviewed edits to opinions, variants or citations.
create or replace function public.fiqh_guard_issue_dependency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare issue_key text;
begin
  if TG_TABLE_NAME = 'opinion_variants' then
    select mo.issue_id into issue_key from public.madhhab_opinions mo
    where mo.id = coalesce(new.opinion_id, old.opinion_id);
  else
    issue_key := coalesce(new.issue_id, old.issue_id);
  end if;
  if exists (select 1 from public.issues i where i.id = issue_key
             and i.review_status in ('approved','published')) then
    raise exception 'Return issue to needs_review before changing approved content';
  end if;
  return coalesce(new, old);
end;
$$;
do $$ declare t text; begin
 foreach t in array array['madhhab_opinions','opinion_variants','issue_citations'] loop
  execute format('drop trigger if exists fiqh_dependency_guard on public.%I', t);
  execute format('create trigger fiqh_dependency_guard before insert or update or delete on public.%I for each row execute function public.fiqh_guard_issue_dependency()', t);
 end loop;
end $$;

create or replace function public.fiqh_write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare issue_key text;
begin
  issue_key := case when TG_TABLE_NAME='issues' then coalesce(new.id, old.id)
    when TG_TABLE_NAME='madhhab_opinions' then coalesce(new.issue_id,old.issue_id)
    when TG_TABLE_NAME='issue_citations' then coalesce(new.issue_id,old.issue_id)
    when TG_TABLE_NAME='opinion_variants' then (select mo.issue_id from public.madhhab_opinions mo where mo.id=coalesce(new.opinion_id,old.opinion_id))
    else null end;
  insert into public.issue_audit (issue_id, table_name, action, old_value, new_value, actor)
  values (issue_key, TG_TABLE_NAME, TG_OP,
     case when TG_OP in ('UPDATE','DELETE') then to_jsonb(old) else null end,
     case when TG_OP in ('UPDATE','INSERT') then to_jsonb(new) else null end,
     auth.uid());
  return coalesce(new,old);
end;
$$;
-- Audit happens server-side; client cannot write audit rows.
do $$ declare t text; begin
  foreach t in array array['issues','madhhab_opinions','opinion_variants','issue_citations'] loop
    execute format('drop trigger if exists fiqh_audit on public.%I', t);
    execute format('create trigger fiqh_audit after insert or update or delete on public.%I for each row execute function public.fiqh_write_audit()', t);
  end loop;
end $$;

create or replace function public.fiqh_review_issue(p_issue_id text, p_status text, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_fiqh_review() then raise exception 'Reviewer permission required'; end if;
  if p_status not in ('needs_review','in_review','approved','published') then
    raise exception 'Invalid status';
  end if;
  if p_status = 'published' and not exists (select 1 from public.issues where id=p_issue_id and review_status='approved') then
    raise exception 'Issue must be approved before publishing';
  end if;
  update public.issues set review_status = p_status,
    published = (p_status='published'), reviewed_by = auth.uid(), reviewed_at = now()
    where id = p_issue_id;
  if not found then raise exception 'Issue not found'; end if;
  insert into public.issue_reviews(issue_id,status,note,reviewer)
    values(p_issue_id,p_status,coalesce(p_note,''),auth.uid());
end;
$$;
revoke all on function public.fiqh_review_issue(text,text,text) from public;
grant execute on function public.fiqh_review_issue(text,text,text) to authenticated;

-- Default deny: no anonymous reads or writes. Members may read; editors write drafts;
-- reviewers/owners may change review state using audited RPC.
do $$ declare t text; begin
 foreach t in array array['app_members','books','chapters','issues','madhhab_opinions','opinion_variants','issue_citations','issue_audit','issue_reviews'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, PUBLIC',t);
  execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
create policy "member reads own role" on public.app_members
 for select to authenticated using (user_id = (select auth.uid()));
create policy "member reads books" on public.books
 for select to authenticated using ((select public.is_fiqh_member()));
create policy "member reads chapters" on public.chapters
 for select to authenticated using ((select public.is_fiqh_member()));
create policy "member reads issues" on public.issues
 for select to authenticated using ((select public.is_fiqh_member()));
create policy "member reads opinions" on public.madhhab_opinions
 for select to authenticated using ((select public.is_fiqh_member()));
create policy "member reads variants" on public.opinion_variants
 for select to authenticated using ((select public.is_fiqh_member()));
create policy "member reads citations" on public.issue_citations
 for select to authenticated using ((select public.is_fiqh_member()));
create policy "member reads audit" on public.issue_audit
 for select to authenticated using ((select public.is_fiqh_member()));
create policy "member reads reviews" on public.issue_reviews
 for select to authenticated using ((select public.is_fiqh_member()));

-- Temporary: editors/owners may write issue content; review fields guarded by trigger.
create policy "editor insert issues" on public.issues for insert to authenticated
 with check ((select public.can_fiqh_edit()) and review_status = 'needs_review' and published = false);
create policy "editor update issues" on public.issues for update to authenticated
 using ((select public.can_fiqh_edit()) or (select public.can_fiqh_review()))
 with check ((select public.can_fiqh_edit()) or (select public.can_fiqh_review()));

do $$ declare t text; begin
 foreach t in array array['madhhab_opinions','opinion_variants','issue_citations'] loop
  execute format('create policy "editor writes %s" on public.%I for all to authenticated using ((select public.can_fiqh_edit())) with check ((select public.can_fiqh_edit()))',t,t);
  execute format('grant insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;
-- Content fields only. Review fields are writable through fiqh_review_issue()
-- (SECURITY DEFINER), never directly through the client API.
grant insert on public.issues to authenticated;
grant update (title, kind, intro, summary, other_opinions, conclusion, constraints)
  on public.issues to authenticated;
grant usage, select on sequence public.madhhab_opinions_id_seq, public.opinion_variants_id_seq, public.issue_citations_id_seq, public.issue_audit_id_seq, public.issue_reviews_id_seq to authenticated;
-- No user insert/update grant for app_members. The owner is assigned manually in SQL Editor.
-- No anonymous SELECT policies. Public publishing is a *separate future migration*.
