-- 1) Сначала зарегистрируйтесь в TaskFlow под своим обычным аккаунтом.
-- 2) Замените email ниже на почту этого аккаунта и выполните SQL.
-- Это назначит ваш аккаунт администратором.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from anon, authenticated;

insert into public.admin_users (user_id)
select id
from auth.users
where email = 'YOUR_EMAIL@example.com'
on conflict (user_id) do nothing;

create or replace function public.get_admin_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  ) then
    raise exception 'Access denied';
  end if;

  select jsonb_build_object(
    'users', coalesce(jsonb_agg(
      jsonb_build_object(
        'id', u.id,
        'email', u.email,
        'created_at', u.created_at,
        'tasks', coalesce(t.tasks, '[]'::jsonb)
      ) order by u.created_at desc
    ), '[]'::jsonb)
  )
  into result
  from auth.users u
  left join lateral (
    select jsonb_agg(
      jsonb_build_object(
        'id', task.id,
        'title', task.title,
        'is_done', task.is_done,
        'created_at', task.created_at
      ) order by task.created_at desc
    ) as tasks
    from public.tasks task
    where task.user_id = u.id
  ) t on true;

  return coalesce(result, '{"users":[]}'::jsonb);
end;
$$;

revoke all on function public.get_admin_dashboard() from public, anon;
grant execute on function public.get_admin_dashboard() to authenticated;
