-- Essai local jetable exclusivement, avec tools/sql/stub_schema.sql et la migration téléchargée.
insert into public.student_sessions(token_hash, student_id, expires_at) values
 (encode(extensions.digest('active-test', 'sha256'),'hex'),gen_random_uuid(),now()+interval '1 hour'),
 (encode(extensions.digest('expired-test','sha256'),'hex'),gen_random_uuid(),now()-interval '1 hour');
set role anon;
do $$ begin
 if public.student_get_cub_outfit('active-test') is distinct from 'auto' then raise exception 'défaut auto manquant'; end if;
 if public.student_get_cub_outfit('expired-test') is not null or public.student_get_cub_outfit('bad-test') is not null or public.student_get_cub_outfit(null) is not null then raise exception 'session invalide acceptée'; end if;
 if has_table_privilege('app_settings','SELECT') or has_table_privilege('app_settings','UPDATE') then raise exception 'accès direct anonyme'; end if;
end $$;
reset role;
insert into public.app_settings(key,value) values ('cub_outfit','"halloween"'), ('other_setting','"private"');
set role anon;
do $$ begin
 if public.student_get_cub_outfit('active-test') is distinct from 'halloween' then raise exception 'réglage global non propagé'; end if;
end $$;
reset role;
update public.app_settings set value = '{"not":"an outfit"}' where key='cub_outfit';
set role authenticated;
do $$ begin
 if public.student_get_cub_outfit('active-test') is distinct from 'auto' then raise exception 'valeur invalide non filtrée'; end if;
end $$;
reset role;
