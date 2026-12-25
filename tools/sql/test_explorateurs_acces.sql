-- Essai local jetable exclusivement (tools/sql/stub_schema.sql + docs/explorateurs/acces-prive-proposition.sql).
-- Toutes les données sont inventées : une « carte familiale » fictive de trois lignes, des élèves fictifs.
\set ON_ERROR_STOP 1
insert into public.teachers(id, email, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001','admin@essai.invalid','admin'),
 ('bbbbbbbb-0000-0000-0000-000000000002','prof@essai.invalid','teacher');
insert into public.classes(id, teacher_id, name) values ('cccccccc-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000002','Classe fictive');
insert into public.students(id, teacher_id, class_id, nickname) values
 ('50000000-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','autorise'),
 ('50000000-0000-0000-0000-000000000002','bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','autre'),
 ('50000000-0000-0000-0000-000000000003','bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','retire'),
 ('50000000-0000-0000-0000-000000000004','bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','suspendu');
insert into public.student_sessions(token_hash, student_id, expires_at) values
 (encode(extensions.digest('jeton-autorise','sha256'),'hex'),'50000000-0000-0000-0000-000000000001',now()+interval '1 hour'),
 (encode(extensions.digest('jeton-expire','sha256'),'hex'),'50000000-0000-0000-0000-000000000001',now()-interval '1 minute'),
 (encode(extensions.digest('jeton-autre','sha256'),'hex'),'50000000-0000-0000-0000-000000000002',now()+interval '1 hour'),
 (encode(extensions.digest('jeton-retire','sha256'),'hex'),'50000000-0000-0000-0000-000000000003',now()+interval '1 hour'),
 (encode(extensions.digest('jeton-suspendu','sha256'),'hex'),'50000000-0000-0000-0000-000000000004',now()+interval '1 hour');
create function pg_temp.refuse(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return true; end $$;

-- 1. Sans compte : aucune lecture directe, aucun dépôt, aucune autorisation.
set role anon;
do $$ begin
 if has_table_privilege('public.zoo_explo_private_maps','SELECT') or has_table_privilege('public.zoo_explo_map_grants','SELECT') then raise exception 'lecture directe anonyme'; end if;
 if not pg_temp.refuse($q$select count(*) from public.zoo_explo_private_maps$q$) then raise exception 'table lisible sans compte'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_map_put('famille-essai','Essai','{"id":"famille-essai"}')$q$) then raise exception 'dépôt anonyme accepté'; end if;
 if not pg_temp.refuse($q$select public.zoo__explo_student('jeton-autorise')$q$) then raise exception 'fonction interne appelable'; end if;
 if public.student_explo_map('jeton-autorise','famille-essai') is not null then raise exception 'carte inexistante servie'; end if;
end $$;
reset role;
select 'OK         : sans compte, rien n’est lisible ni modifiable' as controle;

-- 2. Enseignant ordinaire : ni lecture, ni dépôt, ni autorisation, ni liste.
set role authenticated; select set_config('request.jwt.claim.sub','bbbbbbbb-0000-0000-0000-000000000002',false);
do $$ begin
 if has_table_privilege('public.zoo_explo_private_maps','SELECT') or has_table_privilege('public.zoo_explo_map_grants','INSERT') then raise exception 'accès direct enseignant'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_map_put('famille-essai','Essai','{"id":"famille-essai"}')$q$) then raise exception 'dépôt par un enseignant'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_grant('famille-essai','50000000-0000-0000-0000-000000000002')$q$) then raise exception 'autorisation par un enseignant'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_grants('famille-essai')$q$) then raise exception 'liste lue par un enseignant'; end if;
end $$;
reset role;
select 'OK         : un enseignant non administrateur est refusé partout' as controle;

-- 3. Administrateur : dépôt d’une carte fictive, autorisations nominatives.
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
do $$ begin
 if public.admin_explo_map_put('famille-essai','Carte fictive','{"id":"famille-essai","titre":"Carte fictive","voies":[{"t":"rue","p":[[0,0],[10,0]]}],"secret":"repere-invente"}') <> 1 then raise exception 'dépôt'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_map_put('famille-essai','Mauvaise','{"id":"autre"}')$q$) then raise exception 'identifiant du contenu non vérifié'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_map_put('Pas Propre','x','{"id":"Pas Propre"}')$q$) then raise exception 'identifiant mal formé accepté'; end if;
 if not public.admin_explo_grant('famille-essai','50000000-0000-0000-0000-000000000001') or not public.admin_explo_grant('famille-essai','50000000-0000-0000-0000-000000000003') or not public.admin_explo_grant('famille-essai','50000000-0000-0000-0000-000000000004') then raise exception 'autorisation'; end if;
 if public.admin_explo_grant('famille-essai','50000000-0000-0000-0000-0000000000ff') then raise exception 'élève inconnu autorisé'; end if;
 if public.admin_explo_grant('carte-absente','50000000-0000-0000-0000-000000000001') then raise exception 'carte inconnue autorisée'; end if;
 if jsonb_array_length(public.admin_explo_grants('famille-essai')) <> 3 then raise exception 'liste des autorisations'; end if;
end $$;
reset role;
update public.students set ghosted_at = now() where id = '50000000-0000-0000-0000-000000000004';
select 'OK         : l’administrateur dépose une carte fictive et autorise des élèves nommés' as controle;

-- 4. Côté élève : seul l’élève autorisé, avec une session valide, reçoit la carte. Tous les refus se ressemblent.
set role anon;
do $$ begin
 if public.student_explo_map('jeton-autorise','famille-essai') ->> 'secret' is distinct from 'repere-invente' then raise exception 'élève autorisé non servi'; end if;
 if public.student_explo_maps('jeton-autorise') <> '[{"id":"famille-essai","titre":"Carte fictive","version":1}]'::jsonb then raise exception 'liste de l’élève autorisé'; end if;
 if public.student_explo_maps('jeton-autorise')::text like '%repere-invente%' then raise exception 'la liste montre le contenu'; end if;
 if public.student_explo_map('jeton-autre','famille-essai') is not null then raise exception 'élève non autorisé servi'; end if;
 if public.student_explo_maps('jeton-autre') <> '[]'::jsonb then raise exception 'liste de l’élève non autorisé'; end if;
 if public.student_explo_map('jeton-autorise','carte-absente') is not null then raise exception 'carte absente'; end if;
 if public.student_explo_map('jeton-expire','famille-essai') is not null then raise exception 'session expirée servie'; end if;
 if public.student_explo_map('jeton-suspendu','famille-essai') is not null then raise exception 'élève suspendu servi'; end if;
 if public.student_explo_map('jeton-faux','famille-essai') is not null or public.student_explo_map(null,'famille-essai') is not null or public.student_explo_map('','famille-essai') is not null then raise exception 'faux jeton servi'; end if;
 if public.student_explo_map('jeton-autorise',null) is not null or public.student_explo_map('jeton-autorise','%') is not null then raise exception 'identifiant de carte forgé'; end if;
end $$;
reset role;
select 'OK         : seul l’élève autorisé reçoit la carte ; non autorisé, expiré, suspendu, faux jeton, carte inconnue = même refus' as controle;

-- 5. Retrait : effet immédiat ; nouvelle autorisation possible ensuite.
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
do $$ begin
 if public.student_explo_map('jeton-retire','famille-essai') is null then raise exception 'avant retrait'; end if;
 if not public.admin_explo_revoke('famille-essai','50000000-0000-0000-0000-000000000003') then raise exception 'retrait'; end if;
 if public.admin_explo_revoke('famille-essai','50000000-0000-0000-0000-000000000003') then raise exception 'retrait compté deux fois'; end if;
 if public.student_explo_map('jeton-retire','famille-essai') is not null or public.student_explo_maps('jeton-retire') <> '[]'::jsonb then raise exception 'encore servi après retrait'; end if;
 if public.admin_explo_map_put('famille-essai','Carte fictive','{"id":"famille-essai","secret":"version-2"}') <> 2 then raise exception 'remplacement'; end if;
 if public.student_explo_map('jeton-autorise','famille-essai') ->> 'secret' <> 'version-2' or public.student_explo_map('jeton-retire','famille-essai') is not null then raise exception 'après remplacement'; end if;
end $$;
reset role;
select 'OK         : autorisation retirée = refus immédiat, même après une nouvelle version de la carte' as controle;
