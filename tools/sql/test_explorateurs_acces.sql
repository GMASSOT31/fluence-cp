-- Essai local jetable exclusivement (tools/sql/stub_schema.sql + docs/explorateurs/acces-prive-proposition.sql).
-- Toutes les données sont inventées : une « carte familiale » fictive de trois lignes, des élèves fictifs.
\set ON_ERROR_STOP 1
insert into public.teachers(id, email, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001','admin@essai.invalid','admin'),
 ('aaaaaaaa-0000-0000-0000-000000000002','autre-admin@essai.invalid','admin'),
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

-- 0. Interrupteur éteint (état après installation) : même l’administrateur ne peut rien importer ; rien ne sort.
do $$ begin if public.zoo_explo_prive_actif() then raise exception 'allumé dès l’installation'; end if; if (select public from storage.buckets where id = 'explorateurs-prive') then raise exception 'espace public'; end if; end $$;
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
do $$ begin
 if public.admin_explo_state() <> '{"actif": false, "cartes": []}'::jsonb then raise exception 'état'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_map_put('famille-essai','Essai','{"id":"famille-essai"}')$q$) then raise exception 'dépôt interrupteur éteint'; end if;
 if not pg_temp.refuse($q$insert into storage.objects(bucket_id,name,owner_id) values('explorateurs-prive','11111111-1111-1111-1111-111111111111.jpg','aaaaaaaa-0000-0000-0000-000000000001')$q$) then raise exception 'image interrupteur éteint'; end if;
end $$;
reset role;
update public.app_settings set value = '{"actif": true}' where key = 'explo_prive';
select 'OK         : interrupteur éteint à l’installation, espace privé ; éteint = aucun import, même par l’administrateur' as controle;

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
 if not pg_temp.refuse($q$select public.admin_explo_state()$q$) then raise exception 'état lu par un enseignant'; end if;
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
 if not pg_temp.refuse($q$select public.admin_explo_grant('carte-absente','50000000-0000-0000-0000-000000000001')$q$) then raise exception 'carte inconnue autorisée'; end if;
 if jsonb_array_length(public.admin_explo_state() #> '{cartes,0,eleves}') <> 3 then raise exception 'liste des autorisations'; end if;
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

-- 6. Photos : déposées par le propriétaire seulement, sous un nom tiré au hasard ; aucune lecture directe par personne d’autre.
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000001',false);
insert into storage.objects(bucket_id,name,owner_id) values
 ('explorateurs-prive','11111111-1111-1111-1111-111111111111.jpg','aaaaaaaa-0000-0000-0000-000000000001'),('explorateurs-prive','22222222-2222-2222-2222-222222222222.jpg','aaaaaaaa-0000-0000-0000-000000000001');
do $$ declare ph jsonb := '{"id":"p1","path":"11111111-1111-1111-1111-111111111111.jpg","vue":[1,2],"objet":[3,4],"angle":45,"note":"repère inventé"}'; begin
 perform public.admin_explo_map_put('famille-essai','Carte fictive','{"id":"famille-essai","secret":"version-3","limites":[-50,-50,50,50]}');
 if public.admin_explo_photo_put('famille-essai',ph) is not null then raise exception 'première photo'; end if;
 if public.admin_explo_photo_put('famille-essai',ph) is not null then raise exception 'même fichier rangé deux fois : rien à supprimer'; end if;
 if public.admin_explo_photo_put('famille-essai',ph || '{"path":"22222222-2222-2222-2222-222222222222.jpg"}') <> '11111111-1111-1111-1111-111111111111.jpg' then raise exception 'réimport : ancien fichier non rendu'; end if;
 if (public.admin_explo_state() #>> '{cartes,0,photos}') <> '1' then raise exception 'réimport en double'; end if;
 if not pg_temp.refuse(format('select public.admin_explo_photo_put(%L,%L)','famille-essai',ph || '{"id":"p2","path":"33333333-3333-3333-3333-333333333333.jpg"}')) then raise exception 'image absente acceptée'; end if;
 if not pg_temp.refuse(format('select public.admin_explo_photo_put(%L,%L)','famille-essai',ph || '{"id":"p2","objet":[900,4]}')) then raise exception 'point hors carte accepté'; end if;
 if not pg_temp.refuse(format('select public.admin_explo_photo_put(%L,%L)','famille-essai',ph - 'vue')) then raise exception 'point manquant accepté'; end if;
 if not pg_temp.refuse($q$insert into storage.objects(bucket_id,name,owner_id) values('explorateurs-prive','maison.jpg','aaaaaaaa-0000-0000-0000-000000000001')$q$) then raise exception 'nom parlant accepté'; end if;
 if not pg_temp.refuse($q$insert into storage.objects(bucket_id,name,owner_id) values('explorateurs-prive','44444444-4444-4444-4444-444444444444.jpg','aaaaaaaa-0000-0000-0000-000000000002')$q$) then raise exception 'dépôt au nom d’un autre'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_map_delete('famille-essai')$q$) then raise exception 'fiche supprimée avant ses images'; end if;
 if has_function_privilege('authenticated','public.zoo_explo_photos_signables(text,text)','execute') or has_function_privilege('anon','public.zoo_explo_photos_signables(text,text)','execute') then raise exception 'noms de fichiers lisibles par un navigateur'; end if;
end $$;
reset role;
do $$ declare qui text; begin
 foreach qui in array array['','bbbbbbbb-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000002'] loop
  perform set_config('request.jwt.claim.sub',qui,true); execute 'set local role ' || case when qui = '' then 'anon' else 'authenticated' end;
  if (select count(*) from storage.objects) <> 0 then raise exception 'images listées par %', qui; end if;
  delete from storage.objects where bucket_id = 'explorateurs-prive'; if found then raise exception 'images supprimées par %', qui; end if;
  if not pg_temp.refuse('select 1 from public.zoo_explo_private_photos') then raise exception 'fiches lues par %', qui; end if;
  if not pg_temp.refuse($q$select public.admin_explo_photos('famille-essai')$q$) then raise exception 'photos listées par %', qui; end if;
  if not pg_temp.refuse($q$insert into storage.objects(bucket_id,name) values('explorateurs-prive','55555555-5555-5555-5555-555555555555.jpg')$q$) then raise exception 'dépôt par %', qui; end if;
  reset role;
 end loop;
end $$;
select 'OK         : photos rangées par le propriétaire seul, sans doublon au réimport ; sans compte, enseignant et autre administrateur ne listent, ne lisent, ne suppriment rien' as controle;

-- 7. Un autre administrateur : ni voir, ni remplacer, ni autoriser, ni supprimer la carte d’autrui ; il ne sait même pas qu’elle existe.
set role authenticated; select set_config('request.jwt.claim.sub','aaaaaaaa-0000-0000-0000-000000000002',false);
do $$ begin
 if public.admin_explo_state() -> 'cartes' <> '[]'::jsonb then raise exception 'carte d’autrui visible'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_map_put('famille-essai','Prise','{"id":"famille-essai"}')$q$) then raise exception 'remplacement'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_grant('famille-essai','50000000-0000-0000-0000-000000000002')$q$) then raise exception 'autorisation'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_revoke('famille-essai','50000000-0000-0000-0000-000000000001')$q$) then raise exception 'retrait'; end if;
 if not pg_temp.refuse($q$select public.admin_explo_map_delete('famille-essai')$q$) then raise exception 'suppression'; end if;
end $$;
reset role;
select 'OK         : un autre administrateur ne voit ni ne touche la carte' as controle;

-- 8. Interrupteur éteint après coup : plus rien ne sort, pour personne ; retirer une autorisation reste possible.
update public.app_settings set value = '{"actif": false}' where key = 'explo_prive';
do $$ begin if public.student_explo_map('jeton-autorise','famille-essai') is not null or public.student_explo_maps('jeton-autorise') <> '[]'::jsonb or public.zoo_explo_photos_signables('jeton-autorise','famille-essai') <> '[]'::jsonb then raise exception 'encore servi, interrupteur éteint'; end if; end $$;
update public.app_settings set value = '{"actif": true}' where key = 'explo_prive';
do $$ begin if public.student_explo_map('jeton-autorise','famille-essai') is null then raise exception 'rallumé'; end if; end $$;
insert into public.student_sessions(token_hash, student_id, expires_at) values (encode(extensions.digest(repeat('a',64),'sha256'),'hex'),'50000000-0000-0000-0000-000000000001',now()+interval '1 hour'),(encode(extensions.digest(repeat('b',64),'sha256'),'hex'),'50000000-0000-0000-0000-000000000002',now()+interval '1 hour');
select 'OK         : interrupteur éteint = carte, liste et photos coupées pour tous, tout de suite' as controle;
