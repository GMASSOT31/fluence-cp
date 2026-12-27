-- Essai local jetable : tools/sql/stub_schema.sql + 20261215 (Mode Maison) + 20270101 (record de classe des Explorateurs).
-- Toutes les données sont inventées. Le temps qui passe est simulé en reculant started_at (jamais possible depuis l’API).
\set ON_ERROR_STOP 1
insert into public.teachers(id, email, role) values ('bbbbbbbb-0000-0000-0000-000000000002','prof@essai.invalid','teacher'), ('bbbbbbbb-0000-0000-0000-000000000003','prof2@essai.invalid','teacher');
insert into public.classes(id, teacher_id, name) values
 ('cccccccc-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000002','A'), ('cccccccc-0000-0000-0000-000000000002','bbbbbbbb-0000-0000-0000-000000000003','B'),
 ('cccccccc-0000-0000-0000-000000000003','bbbbbbbb-0000-0000-0000-000000000002','Seul'), ('cccccccc-0000-0000-0000-000000000004','bbbbbbbb-0000-0000-0000-000000000002','Maison');
insert into public.students(id, teacher_id, class_id, nickname)
 select ('50000000-0000-0000-0000-00000000000'||n)::uuid, t::uuid, c::uuid, nom from (values
 (1,'bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','lea'), (2,'bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','max'),
 (3,'bbbbbbbb-0000-0000-0000-000000000003','cccccccc-0000-0000-0000-000000000002','zoe'), (4,'bbbbbbbb-0000-0000-0000-000000000003','cccccccc-0000-0000-0000-000000000002','tom'),
 (5,'bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000003','seul'), (6,'bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000004','maison'),
 (7,'bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','ali'), (8,'bbbbbbbb-0000-0000-0000-000000000002','cccccccc-0000-0000-0000-000000000001','eva')) v(n,t,c,nom);
insert into public.student_sessions(token_hash, student_id, expires_at) select encode(extensions.digest('jeton-'||nickname,'sha256'),'hex'), id, now()+interval '1 hour' from public.students;
insert into public.student_sessions(token_hash, student_id, expires_at) values (encode(extensions.digest('jeton-vieux','sha256'),'hex'),'50000000-0000-0000-0000-000000000001',now()-interval '1 minute');
-- un « ancien record personnel » impossible, écrit par la tablette : il ne doit compter pour rien
insert into public.student_progress(student_id, teacher_id, progress, sync_version) select id, teacher_id, '{"coins":5,"avatar":"🦊","hi":{"explo":{"best":3,"n":9,"cartes":{"paris":{"r":"e1","best":3000}}}}}', 1 from public.students;
insert into public.zoo_class_mode(class_id, protection, frozen) values ('cccccccc-0000-0000-0000-000000000004','strict',true);
create function pg_temp.refuse(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return true; end $$;
create function pg_temp.ok(p boolean, t text) returns void language plpgsql as $$ begin if p is not true then raise exception 'ECHEC : %', t; end if; end $$;
-- ouvre une partie commencée il y a p_s secondes
create function pg_temp.partie(qui text, carte text, p_s numeric) returns uuid language plpgsql as $$ declare r jsonb; begin
 r := public.student_explo_start('jeton-'||qui, carte, 'e1'); if r->>'ok' <> 'true' then raise exception 'ouverture refusée : %', r; end if;
 update public.zoo_explo_runs set started_at = clock_timestamp() - p_s * interval '1 second' where id = (r->>'run')::uuid; return (r->>'run')::uuid; end $$;

-- 1. Droits : rien de lisible ni modifiable directement, fonctions internes fermées
do $$ declare r text; t text; f text; begin
 foreach r in array array['anon','authenticated'] loop
  foreach t in array array['public.zoo_explo_runs','public.zoo_explo_records'] loop
   perform pg_temp.ok(not has_table_privilege(r,t,'SELECT') and not has_table_privilege(r,t,'INSERT') and not has_table_privilege(r,t,'UPDATE') and not has_table_privilege(r,t,'DELETE'), t||' ouvert à '||r::text); end loop;
  foreach f in array array['public.zoo__explo_epreuve(text,text)','public.zoo__explo_refus(uuid,text,text)','public.zoo__explo_session(text)','public.zoo__explo_best(uuid,text,text)'] loop
   perform pg_temp.ok(not has_function_privilege(r,f,'EXECUTE'), f||' ouverte à '||r::text); end loop;
  foreach f in array array['public.student_explo_start(text,text,text)','public.student_explo_finish(text,uuid,integer)','public.student_explo_reward(text,uuid,bigint)','public.student_explo_records(text)'] loop
   perform pg_temp.ok(has_function_privilege(r,f,'EXECUTE'), f||' fermée à '||r::text); end loop;
 end loop;
 perform pg_temp.ok((select bool_and(relrowsecurity) from pg_class where relname in ('zoo_explo_runs','zoo_explo_records')), 'protection par ligne');
 perform pg_temp.ok(pg_temp.refuse($q$select public.student_explo_start('faux','paris','e1')$q$) and pg_temp.refuse($q$select public.student_explo_start('jeton-vieux','paris','e1')$q$)
  and pg_temp.refuse($q$select public.student_explo_finish('faux',gen_random_uuid(),40000)$q$) and pg_temp.refuse($q$select public.student_explo_records(null)$q$), 'session fausse ou expirée');
end $$;
select 'OK         : tables fermées, fonctions internes fermées, session fausse ou expirée refusée' as controle;

-- 2. L’ancien record personnel ne prouve rien ; premier temps, puis record de la classe pris à un camarade
do $$ declare p uuid; r jsonb; begin
 perform pg_temp.ok(public.student_explo_records('jeton-lea')->'records' = '{}' and public.student_explo_records('jeton-lea')->'mine' = '{}', 'ancien record pris en compte');
 p := pg_temp.partie('lea','paris',70); r := public.student_explo_finish('jeton-lea',p,70000);
 perform pg_temp.ok(r->>'ok'='true' and r->>'first'='true' and r->>'absolute'='false' and (r->>'gain')::int=0, 'premier temps '||r::text);
 p := pg_temp.partie('max','paris',60.4); r := public.student_explo_finish('jeton-max',p,60300);
 perform pg_temp.ok(r->>'absolute'='true' and (r->>'gain')::int=10 and r->'prevAbs'->>'nickname'='lea' and (r->'prevAbs'->>'value')::int=70000, 'record pris '||r::text);
 r := public.student_explo_records('jeton-lea');
 perform pg_temp.ok((r->'records'->'paris:e1'->>'value')::int=60300 and r->'records'->'paris:e1'->>'nickname'='max' and r->'records'->'paris:e1'->>'avatar'='🦊' and r->'records'->'paris:e1'->>'mine'='false' and (r->'mine'->>'paris:e1')::int=70000, 'affichage '||r::text);
 -- plus lent : rien ne change ; à égalité, le premier arrivé garde le record
 p := pg_temp.partie('lea','paris',80); r := public.student_explo_finish('jeton-lea',p,80000); perform pg_temp.ok(r->>'record'='false' and (r->>'gain')::int=0, 'plus lent '||r::text);
 p := pg_temp.partie('lea','paris',60.3); r := public.student_explo_finish('jeton-lea',p,60300); perform pg_temp.ok(r->>'record'='true' and r->>'absolute'='false' and (r->>'gain')::int=3, 'égalité '||r::text);
 perform pg_temp.ok(public.student_explo_records('jeton-lea')->'records'->'paris:e1'->>'nickname'='max', 'égalité : premier arrivé');
end $$;
select 'OK         : ancien record ignoré ; plus petit temps = meilleur ; détenteur et égalité justes' as controle;

-- 3. Appels répétés, falsifiés, trop rapides ou trop lents
do $$ declare p uuid; q uuid; r jsonb; s jsonb; n int; v bigint; begin
 p := pg_temp.partie('max','paris',55); r := public.student_explo_finish('jeton-max',p,55000); s := public.student_explo_finish('jeton-max',p,55000);
 perform pg_temp.ok(r=s and (r->>'gain')::int=3, 'appel répété : même réponse'); select x.n into n from public.zoo_explo_records x where student_id='50000000-0000-0000-0000-000000000002'; perform pg_temp.ok(n=2, 'partie comptée une fois');
 perform pg_temp.ok(public.student_explo_finish('jeton-max',p,30000)->>'reason'='partie', 'même partie, autre temps');
 perform pg_temp.ok(public.student_explo_finish('jeton-lea',p,55000)->>'reason'='partie', 'partie d’un autre élève');
 perform pg_temp.ok(public.student_explo_finish('jeton-max',gen_random_uuid(),55000)->>'reason'='partie', 'partie inventée');
 -- récompense : version vérifiée, versée une seule fois, jamais par un autre
 perform pg_temp.ok(pg_temp.refuse(format('select public.student_explo_reward(%L,%L,0)','jeton-max',p)), 'mauvaise version');
 perform pg_temp.ok((public.student_explo_reward('jeton-lea',p,1)->>'gain')::int=0, 'récompense volée');
 r := public.student_explo_reward('jeton-max',p,1); perform pg_temp.ok((r->>'gain')::int=3 and (r->>'coins')::int=8 and (r->>'version')::int=2, 'pièces '||r::text);
 r := public.student_explo_reward('jeton-max',p,2); perform pg_temp.ok((r->>'gain')::int=0 and (r->>'coins')::int=8 and (r->>'version')::int=2, 'pièces versées deux fois '||r::text);
 -- 20 s réelles mais 40 s annoncées ; 90 s réelles mais 40 s annoncées : écart avec l’horloge du serveur
 for n in select unnest(array[20,90]) loop p := pg_temp.partie('max','paris',n); perform pg_temp.ok(public.student_explo_finish('jeton-max',p,40000)->>'reason'='temps', 'écart '||n);
  perform pg_temp.ok(public.student_explo_finish('jeton-max',p,n*1000)->>'ok'='false', 'seconde chance après un refus'); end loop;
 for n in select unnest(array[0,-100,120000,125000,24900,40050]) loop p := pg_temp.partie('max','paris',n/1000.0); perform pg_temp.ok(public.student_explo_finish('jeton-max',p,n)->>'reason'='temps', 'borne '||n); end loop;
 p := pg_temp.partie('max','paris',40); perform pg_temp.ok(public.student_explo_finish('jeton-max',p,null)->>'reason'='temps', 'sans temps');
 p := pg_temp.partie('eva','paris',119.9); perform pg_temp.ok(public.student_explo_finish('jeton-eva',p,119900)->>'ok'='true', '119,9 s accepté');
 -- quitter ou recommencer : l’ancienne partie ne vaut plus rien
 p := pg_temp.partie('max','paris',50); q := pg_temp.partie('max','paris',50);
 perform pg_temp.ok(public.student_explo_finish('jeton-max',p,50000)->>'ok'='false' and public.student_explo_finish('jeton-max',q,50000)->>'ok'='true', 'une seule partie ouverte');
 perform pg_temp.ok((public.student_explo_records('jeton-lea')->'records'->'paris:e1'->>'value')::int=50000, 'record final');
end $$;
select 'OK         : appels répétés, falsifiés, hors bornes ou incohérents avec l’horloge du serveur : sans effet ; pièces versées une fois' as controle;

-- 4. Cartes et règles : liste fermée, carte de classe selon le choix de l’enseignant, records séparés
do $$ declare p uuid; r jsonb; begin
 perform pg_temp.ok(public.student_explo_start('jeton-lea','essai','e1')->>'reason'='epreuve' and public.student_explo_start('jeton-lea','paris','e0')->>'reason'='epreuve' and public.student_explo_start('jeton-lea',null,'e1')->>'reason'='epreuve', 'épreuve inconnue');
 perform pg_temp.ok(public.student_explo_start('jeton-lea','buffon','e1')->>'reason'='carte', 'carte non cochée');
 insert into public.teacher_zoo_settings(teacher_id, settings) values ('bbbbbbbb-0000-0000-0000-000000000002','{"explo":{"cartes":{"buffon":{"classes":["cccccccc-0000-0000-0000-000000000001"]}}}}');
 p := pg_temp.partie('lea','buffon',45); r := public.student_explo_finish('jeton-lea',p,45000); perform pg_temp.ok(r->>'ok'='true' and r->>'first'='true', 'carte cochée '||r::text);
 r := public.student_explo_records('jeton-max'); perform pg_temp.ok((r->'records'->'paris:e1'->>'value')::int=50000 and (r->'records'->'buffon:e1'->>'value')::int=45000, 'records séparés '||r::text);
 perform pg_temp.ok(public.student_explo_start('jeton-zoe','buffon','e1')->>'reason'='carte' and not public.student_explo_records('jeton-zoe')->'records' ? 'buffon:e1', 'autre classe : carte fermée');
 -- carte retirée pendant la partie
 p := pg_temp.partie('max','buffon',40); update public.teacher_zoo_settings set settings='{}'; perform pg_temp.ok(public.student_explo_finish('jeton-max',p,40000)->>'reason'='carte', 'carte retirée');
 perform pg_temp.ok(not public.student_explo_records('jeton-max')->'records' ? 'buffon:e1', 'record d’une carte retirée encore montré');
end $$;
select 'OK         : liste fermée de cartes et de règles ; carte de classe selon l’enseignant ; un record par carte' as controle;

-- 5. Classes, classe d’un seul élève, Mode Maison, récompenses coupées, élève suspendu, changement de classe
do $$ declare p uuid; r jsonb; begin
 perform pg_temp.ok(public.student_explo_records('jeton-zoe')->'records'='{}', 'record d’une autre classe visible');
 p := pg_temp.partie('zoe','paris',110); r := public.student_explo_finish('jeton-zoe',p,110000); perform pg_temp.ok(r->>'ok'='true' and r->'prevAbs'='null', 'autre classe '||r::text);
 perform pg_temp.ok((public.student_explo_records('jeton-lea')->'records'->'paris:e1'->>'value')::int=50000, 'classe A modifiée par la classe B');
 p := pg_temp.partie('seul','paris',60); r := public.student_explo_finish('jeton-seul',p,60000); perform pg_temp.ok(r->>'absolute'='false' and public.student_explo_records('jeton-seul')->'records'='{}' and (public.student_explo_records('jeton-seul')->>'classSize')::int=1, 'élève seul '||r::text);
 perform pg_temp.ok(public.student_explo_start('jeton-maison','paris','e1')->>'reason'='maison', 'Mode Maison');
 p := pg_temp.partie('ali','paris',40); insert into public.zoo_class_mode(class_id, protection, frozen) values ('cccccccc-0000-0000-0000-000000000001','strict',true);
 perform pg_temp.ok(public.student_explo_finish('jeton-ali',p,40000)->>'reason'='maison', 'passage en Mode Maison pendant la partie'); delete from public.zoo_class_mode where class_id='cccccccc-0000-0000-0000-000000000001';
 update public.teacher_zoo_settings set settings='{"reward":false}'; perform pg_temp.ok(public.student_explo_start('jeton-ali','paris','e1')->>'reason'='recompenses', 'récompenses coupées'); update public.teacher_zoo_settings set settings='{}';
 update public.students set ghosted_at=now() where nickname='ali'; perform pg_temp.ok(public.student_explo_start('jeton-ali','paris','e1')->>'reason'='eleve', 'élève suspendu'); update public.students set ghosted_at=null where nickname='ali';
 p := pg_temp.partie('ali','paris',40); update public.students set class_id='cccccccc-0000-0000-0000-000000000002', teacher_id='bbbbbbbb-0000-0000-0000-000000000003' where nickname='ali';
 perform pg_temp.ok(public.student_explo_finish('jeton-ali',p,40000)->>'reason'='classe', 'classe changée pendant la partie');
 update public.students set class_id='cccccccc-0000-0000-0000-000000000001', teacher_id='bbbbbbbb-0000-0000-0000-000000000002' where nickname='ali';
 perform pg_temp.ok((select bool_and(progress->'hi'='{"explo":{"best":3,"n":9,"cartes":{"paris":{"r":"e1","best":3000}}}}') from public.student_progress), 'progress.hi modifié');
end $$;
select 'OK         : autre classe, élève seul, Mode Maison, récompenses coupées, suspension, changement de classe ; progress.hi intact' as controle;
