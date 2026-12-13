-- Seul le choix vestimentaire est transmis ; app_settings conserve sa RLS admin.
begin;
create or replace function public.student_get_cub_outfit(p_token text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when a.value #>> '{}' in ('auto', 'none', 'noel', 'hiver', 'carnaval', 'printemps', 'ete', 'rentree', 'halloween')
      then a.value #>> '{}' else 'auto' end
    from public.app_settings a where a.key = 'cub_outfit'
  ), 'auto')
  where exists (
    select 1 from public.student_sessions ss
    where ss.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and ss.expires_at > now()
  )
$$;
revoke all on function public.student_get_cub_outfit(text) from public;
grant execute on function public.student_get_cub_outfit(text) to anon, authenticated;
commit;
