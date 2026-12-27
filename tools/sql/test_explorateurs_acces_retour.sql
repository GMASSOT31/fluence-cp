-- Suppression complète d’une carte privée, puis retour arrière de la proposition. Essai local jetable, après test_explorateurs_acces.sql.
\set ON_ERROR_STOP 1
\set VERBOSITY terse
\set ON_ERROR_STOP 0
\i ../../docs/explorateurs/acces-prive-retour-arriere.sql
rollback;
\set ON_ERROR_STOP 1
do $$ begin if to_regclass('public.zoo_explo_private_maps') is null then raise exception 'retour arrière alors qu’il reste des images'; end if; end $$;
delete from storage.objects where bucket_id = 'explorateurs-prive';
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
do $$ begin if not public.admin_explo_map_delete('famille-essai') then raise exception 'suppression'; end if; end $$;
reset role;
do $$ begin if exists (select 1 from public.zoo_explo_private_photos) or exists (select 1 from public.zoo_explo_map_grants) then raise exception 'restes après suppression'; end if; end $$;
\i ../../docs/explorateurs/acces-prive-retour-arriere.sql
do $$ begin
 if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like '%explo%') or exists (select 1 from pg_tables where schemaname = 'public' and tablename like 'zoo_explo%') or exists (select 1 from pg_policies where policyname like 'explo_prive%') then raise exception 'restes après retour arrière'; end if;
end $$;
\i ../../docs/explorateurs/acces-prive-proposition.sql
select 'OK         : carte supprimée sans reste ; retour arrière refusé s’il reste une image, complet sinon, réinstallable' as controle;
