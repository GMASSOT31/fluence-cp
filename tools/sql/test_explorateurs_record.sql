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
 perform pg_temp.ok(r->>'ok'='true' and r->>'first'='true' and r->>'absolute'='false' and (r->>'gain')::int=1, 'premier temps : pièce de l’objectif '||r::text);
 p := pg_temp.partie('max','paris',60.4); r := public.student_explo_finish('jeton-max',p,60300);
 perform pg_temp.ok(r->>'absolute'='true' and (r->>'gain')::int=10 and r->'prevAbs'->>'nickname'='lea' and (r->'prevAbs'->>'value')::int=70000, 'record pris '||r::text);
 r := public.student_explo_records('jeton-lea');
 perform pg_temp.ok((r->'records'->'paris:e1'->>'value')::int=60300 and r->'records'->'paris:e1'->>'nickname'='max' and r->'records'->'paris:e1'->>'avatar'='🦊' and r->'records'->'paris:e1'->>'mine'='false' and (r->'mine'->>'paris:e1')::int=70000, 'affichage '||r::text);
 -- plus lent : rien ne change ; à égalité, le premier arrivé garde le record
 p := pg_temp.partie('lea','paris',80); r := public.student_explo_finish('jeton-lea',p,80000); perform pg_temp.ok(r->>'record'='false' and (r->>'gain')::int=1, 'plus lent : pièce de l’objectif '||r::text);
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
 r := public.student_explo_reward('jeton-max',p,2); perform pg_temp.ok((r->>'gain')::int=0 and (r->>'deja')::int=3 and (r->>'coins')::int=8 and (r->>'version')::int=2, 'pièces versées deux fois '||r::text);
 -- 20 s réelles mais 40 s annoncées ; 90 s réelles mais 40 s annoncées : écart avec l’horloge du serveur
 for n in select unnest(array[20,90]) loop p := pg_temp.partie('max','paris',n); perform pg_temp.ok(public.student_explo_finish('jeton-max',p,40000)->>'reason'='temps', 'écart '||n);
  perform pg_temp.ok(public.student_explo_finish('jeton-max',p,n*1000)->>'ok'='false', 'seconde chance après un refus'); end loop;
 for n in select unnest(array[0,-100,120000,125000,24900,40050]) loop p := pg_temp.partie('max','paris',n/1000.0); r := public.student_explo_finish('jeton-max',p,n); perform pg_temp.ok(r->>'reason'='temps' and not r ? 'gain', 'borne '||n); end loop;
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

-- 6. Situation changée ENTRE la fin de la partie et le versement de la prime. Règle : tout est revérifié au versement ; un refus est définitif
--    (la situation redevenue normale ne rend pas la prime), rien n’est écrit dans la sauvegarde, le temps vérifié reste acquis.
--    prime(qui, carte) = partie gagnée qui vaut +3 (record personnel battu), pas encore versée. Chaque élève part de 5 pièces, version 1.
create function pg_temp.prime(qui text, carte text) returns uuid language plpgsql as $$ declare p uuid; r jsonb; s uuid := (select id from public.students where nickname=qui); begin
 delete from public.zoo_explo_records where student_id=s; insert into public.zoo_explo_records(student_id,map,rules,best_ms) values (s,carte,'e1',100000);
 update public.student_progress set progress=progress||'{"coins":5}', sync_version=1 where student_id=s;
 p := pg_temp.partie(qui,carte,90); r := public.student_explo_finish('jeton-'||qui,p,90000); if r->>'gain' <> '3' then raise exception 'prime attendue : %', r; end if; return p; end $$;
create function pg_temp.solde(qui text) returns text language sql as $$ select (progress->>'coins')||' v'||sync_version from public.student_progress p join public.students s on s.id=p.student_id where nickname=qui $$;
create function pg_temp.refusee(qui text, p uuid, motif text) returns void language plpgsql as $$ declare r jsonb; begin
 r := public.student_explo_reward('jeton-'||qui,p,1); perform pg_temp.ok((r->>'gain')::int=0 and r->>'reason'=motif and pg_temp.solde(qui)='5 v1', motif||' : prime versée à tort '||r::text||' '||pg_temp.solde(qui));
 perform pg_temp.ok((select forfeited=motif and credited_at is null and result->>'ok'='true' from public.zoo_explo_runs where id=p), motif||' : refus non gardé'); end $$;
create function pg_temp.jamais(qui text, p uuid, t text) returns void language plpgsql as $$ declare i int; begin
 for i in 1..2 loop perform pg_temp.ok((public.student_explo_reward('jeton-'||qui,p,1)->>'gain')::int=0 and pg_temp.solde(qui)='5 v1', t||' : prime rendue après coup'); end loop; end $$;
do $$ declare p uuid; q uuid; r jsonb; c uuid := 'cccccccc-0000-0000-0000-000000000001'; prof uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
 oui jsonb := '{"explo":{"cartes":{"buffon":{"classes":["cccccccc-0000-0000-0000-000000000001"]}}}}'; begin
 update public.teacher_zoo_settings set settings=oui where teacher_id=prof;
 -- témoin : rien n’a changé, la prime est versée une fois
 p := pg_temp.prime('lea','buffon'); r := public.student_explo_reward('jeton-lea',p,1); perform pg_temp.ok((r->>'gain')::int=3 and pg_temp.solde('lea')='8 v2' and (public.student_explo_reward('jeton-lea',p,2)->>'gain')::int=0 and pg_temp.solde('lea')='8 v2', 'témoin '||r::text);
 -- carte Quartier Buffon retirée à la classe, puis remise
 p := pg_temp.prime('lea','buffon'); update public.teacher_zoo_settings set settings='{"explo":{"cartes":{"buffon":{"classes":[]}}}}' where teacher_id=prof; perform pg_temp.refusee('lea',p,'carte');
 perform pg_temp.ok(not public.student_explo_records('jeton-lea')->'mine' ? 'buffon:e1', 'record d’une carte retirée encore montré');
 update public.teacher_zoo_settings set settings=oui where teacher_id=prof; perform pg_temp.jamais('lea',p,'carte remise');
 perform pg_temp.ok((public.student_explo_records('jeton-lea')->'mine'->>'buffon:e1')::int=90000, 'temps vérifié perdu');
 -- récompenses coupées, puis rallumées
 p := pg_temp.prime('lea','paris'); update public.teacher_zoo_settings set settings=oui||'{"reward":false}' where teacher_id=prof; perform pg_temp.refusee('lea',p,'recompenses');
 update public.teacher_zoo_settings set settings=oui||'{"reward":true}' where teacher_id=prof; perform pg_temp.jamais('lea',p,'récompenses rallumées');
 -- gel, vacances, hors horaires, élève absent de la séance, exception manuelle : tout ce que zoo__student_mode appelle « home »
 for r in select * from jsonb_array_elements('[{"frozen":true},{"protection":"auto","holidays":[{"from":"2000-01-01","to":"2999-01-01","label":"Vacances"}]},{"protection":"auto","schedule":{}},{"protection":"strict"},{"protection":"auto","override":"home","override_until":"2999-01-01"}]') loop
  p := pg_temp.prime('lea','paris'); delete from public.zoo_class_mode where class_id=c;
  insert into public.zoo_class_mode(class_id,protection,frozen,schedule,holidays,override,override_until) values (c, coalesce(r->>'protection','auto'), coalesce((r->>'frozen')::boolean,false), coalesce(r->'schedule','{"1":[["00:00","24:00"]],"2":[["00:00","24:00"]],"3":[["00:00","24:00"]],"4":[["00:00","24:00"]],"5":[["00:00","24:00"]],"6":[["00:00","24:00"]],"7":[["00:00","24:00"]]}'), coalesce(r->'holidays','[]'), r->>'override', (r->>'override_until')::timestamptz);
  perform pg_temp.refusee('lea',p,'maison'); delete from public.zoo_class_mode where class_id=c; perform pg_temp.jamais('lea',p,'retour en classe '||r::text); end loop;
 -- gel entre le départ et la fin : ni temps, ni prime ; le dégel ne rend rien
 p := pg_temp.partie('ali','paris',45); insert into public.zoo_class_mode(class_id,frozen) values (c,true); r := public.student_explo_finish('jeton-ali',p,45000); delete from public.zoo_class_mode where class_id=c;
 perform pg_temp.ok(r->>'reason'='maison' and public.student_explo_finish('jeton-ali',p,45000)=r and (public.student_explo_reward('jeton-ali',p,1)->>'gain')::int=0 and not exists(select 1 from public.zoo_explo_records where student_id='50000000-0000-0000-0000-000000000007'), 'gel entre départ et fin '||r::text);
 -- élève, enseignant ou classe suspendus : session encore ouverte (suspension en cours), puis réactivation
 p := pg_temp.prime('lea','paris'); update public.students set ghosted_at=now() where nickname='lea'; perform pg_temp.refusee('lea',p,'eleve'); update public.students set ghosted_at=null where nickname='lea'; perform pg_temp.jamais('lea',p,'élève réactivé');
 p := pg_temp.prime('lea','paris'); update public.teachers set ghosted_at=now() where id=prof; perform pg_temp.refusee('lea',p,'eleve'); update public.teachers set ghosted_at=null where id=prof; perform pg_temp.jamais('lea',p,'enseignant réactivé');
 p := pg_temp.prime('lea','paris'); q := pg_temp.partie('max','paris',50); update public.classes set ghosted_at=now() where id=c; perform pg_temp.refusee('lea',p,'eleve');
 perform pg_temp.ok(public.student_explo_finish('jeton-max',q,50000)->>'reason'='eleve' and public.student_explo_start('jeton-lea','paris','e1')->>'reason'='eleve' and public.student_explo_records('jeton-lea')->'records'='{}', 'classe suspendue');
 update public.classes set ghosted_at=null where id=c; perform pg_temp.jamais('lea',p,'classe réactivée');
 -- suspension habituelle : manage_student ferme aussi les sessions ; l’appel échoue sans rien écrire
 p := pg_temp.prime('lea','paris'); delete from public.student_sessions where student_id=(select id from public.students where nickname='lea'); perform pg_temp.ok(pg_temp.refuse(format('select public.student_explo_reward(%L,%L,1)','jeton-lea',p)) and pg_temp.solde('lea')='5 v1', 'session fermée');
 insert into public.student_sessions(token_hash,student_id,expires_at) select encode(extensions.digest('jeton-lea','sha256'),'hex'), id, now()+interval '1 hour' from public.students where nickname='lea';
 -- changement de classe : la prime appartenait à l’ancienne ; le retour ne la rend pas
 p := pg_temp.prime('lea','paris'); update public.students set class_id='cccccccc-0000-0000-0000-000000000002', teacher_id='bbbbbbbb-0000-0000-0000-000000000003' where nickname='lea'; perform pg_temp.refusee('lea',p,'classe');
 update public.students set class_id=c, teacher_id=prof where nickname='lea'; perform pg_temp.jamais('lea',p,'retour dans la classe');
 -- mauvaise version : rien de versé ni de perdu ; la prime reste due une fois
 p := pg_temp.prime('lea','paris'); perform pg_temp.ok(pg_temp.refuse(format('select public.student_explo_reward(%L,%L,7)','jeton-lea',p)) and pg_temp.solde('lea')='5 v1', 'mauvaise version'); perform pg_temp.ok((public.student_explo_reward('jeton-lea',p,1)->>'gain')::int=3 and pg_temp.solde('lea')='8 v2', 'reprise après conflit');
end $$;
select 'OK         : entre la fin et le versement : carte retirée, récompenses coupées, gel, vacances, horaires, suspension, classe changée : prime refusée pour toujours, sauvegarde intacte' as controle;

-- 7. Élève suspendu : son temps est gardé, mais il n’est ni montré, ni compté, ni un camarade à battre ; il revient avec son temps
do $$ declare p uuid; r jsonb; c uuid := 'cccccccc-0000-0000-0000-000000000002'; begin
 delete from public.zoo_explo_records; insert into public.zoo_explo_records(student_id,map,rules,best_ms) select id,'paris','e1',case nickname when 'tom' then 40000 when 'zoe' then 70000 end from public.students where class_id=c;
 insert into public.zoo_explo_records(student_id,map,rules,best_ms) values ('50000000-0000-0000-0000-000000000004','paris','e0',30000);   -- autre règle : non comparable
 r := public.student_explo_records('jeton-zoe'); perform pg_temp.ok((r->>'classSize')::int=2 and r->'records'->'paris:e1'->>'nickname'='tom' and (r->'records'->'paris:e1'->>'value')::int=40000, 'avant suspension '||r::text);
 update public.students set ghosted_at=now() where nickname='tom'; r := public.student_explo_records('jeton-zoe');
 perform pg_temp.ok((r->>'classSize')::int=1 and r->'records'='{}' and (r->'mine'->>'paris:e1')::int=70000 and r::text not like '%tom%', 'élève suspendu montré '||r::text);
 perform pg_temp.ok(public.student_explo_records('jeton-tom')->'mine'='{}' and public.student_explo_records('jeton-tom')->'records'='{}', 'l’élève suspendu voit encore la classe');
 p := pg_temp.partie('zoe','paris',35); r := public.student_explo_finish('jeton-zoe',p,35000); perform pg_temp.ok((r->>'gain')::int=3 and r->>'absolute'='false' and r->'prevAbs'='null', 'record « pris » à un élève suspendu '||r::text);
 update public.students set ghosted_at=null where nickname='tom'; r := public.student_explo_records('jeton-tom'); perform pg_temp.ok((r->>'classSize')::int=2 and r->'records'->'paris:e1'->>'nickname'='zoe' and (r->'mine'->>'paris:e1')::int=40000, 'réactivé '||r::text);
 -- l’élève change de classe : l’ancienne ne le voit plus, il ne voit que la nouvelle
 update public.students set class_id='cccccccc-0000-0000-0000-000000000003', teacher_id='bbbbbbbb-0000-0000-0000-000000000002' where nickname='zoe';
 perform pg_temp.ok(public.student_explo_records('jeton-tom')::text not like '%zoe%' and public.student_explo_records('jeton-zoe')::text not like '%tom%', 'visibilité d’un autre groupe');
 update public.students set class_id=c, teacher_id='bbbbbbbb-0000-0000-0000-000000000003' where nickname='zoe';
 -- carte retirée ET gel : la carte retirée ne réapparaît pas
 insert into public.zoo_explo_records(student_id,map,rules,best_ms) values ('50000000-0000-0000-0000-000000000004','buffon','e1',50000); insert into public.zoo_class_mode(class_id,frozen) values (c,true);
 perform pg_temp.ok(public.student_explo_records('jeton-tom')::text not like '%buffon%', 'carte non permise montrée pendant un gel'); delete from public.zoo_class_mode where class_id=c;
 perform pg_temp.ok((select bool_and(progress->'hi'='{"explo":{"best":3,"n":9,"cartes":{"paris":{"r":"e1","best":3000}}}}') from public.student_progress), 'progress.hi modifié');
end $$;
select 'OK         : élève suspendu ni montré ni compté, puis de retour avec son temps ; jamais un autre groupe, une autre règle ou une carte retirée' as controle;

-- 8. La pièce de l’objectif est décidée et versée par le serveur, comme les autres : avant, la tablette la donnait et l’annonçait elle-même.
--    a) récompenses coupées, carte retirée, gel, suspension ou classe changée pendant la partie : refusée à la fin, jamais rendue ensuite ;
--    b) la même chose entre la fin et le versement ; c) versée une fois, « deja » le redit ; d) temps invérifiable : objectif seul, sans record.
do $$ declare p uuid; r jsonb; m text; fait text; defait text; n int; c uuid := 'cccccccc-0000-0000-0000-000000000001'; s uuid := '50000000-0000-0000-0000-000000000008'; begin
 update public.teacher_zoo_settings set settings='{"explo":{"cartes":{"buffon":{"classes":["cccccccc-0000-0000-0000-000000000001"]}}}}' where teacher_id='bbbbbbbb-0000-0000-0000-000000000002';
 for m, fait, defait in select * from (values
  ('recompenses', $q$update public.teacher_zoo_settings set settings=settings||'{"reward":false}'$q$, $q$update public.teacher_zoo_settings set settings=settings-'reward'$q$),
  ('carte', $q$update public.teacher_zoo_settings set settings=settings||'{"garde":true}'||jsonb_build_object('explo','{"cartes":{"buffon":{"classes":[]}}}'::jsonb)$q$, $q$update public.teacher_zoo_settings set settings='{"explo":{"cartes":{"buffon":{"classes":["cccccccc-0000-0000-0000-000000000001"]}}}}'$q$),
  ('maison', $q$insert into public.zoo_class_mode(class_id,frozen) values ('cccccccc-0000-0000-0000-000000000001',true)$q$, $q$delete from public.zoo_class_mode where class_id='cccccccc-0000-0000-0000-000000000001'$q$),
  ('eleve', $q$update public.students set ghosted_at=now() where nickname='eva'$q$, $q$update public.students set ghosted_at=null where nickname='eva'$q$),
  ('classe', $q$update public.students set class_id='cccccccc-0000-0000-0000-000000000003' where nickname='eva'$q$, $q$update public.students set class_id='cccccccc-0000-0000-0000-000000000001' where nickname='eva'$q$)) v loop
  for n in 1..2 loop   -- 1 = avant la fin, 2 = entre la fin et le versement
   delete from public.zoo_explo_records where student_id=s; update public.student_progress set progress=progress||'{"coins":5}', sync_version=1 where student_id=s;
   p := pg_temp.partie('eva', case m when 'carte' then 'buffon' else 'paris' end, 70);
   if n=1 then execute fait; r := public.student_explo_finish('jeton-eva',p,70000); perform pg_temp.ok(r->>'reason'=m and not r ? 'gain', m||' pendant la partie '||r::text); perform pg_temp.ok((public.student_explo_reward('jeton-eva',p,1)->>'gain')::int=0 and pg_temp.solde('eva')='5 v1', m||' : pièce versée');
   else r := public.student_explo_finish('jeton-eva',p,70000); perform pg_temp.ok((r->>'gain')::int=1, 'objectif dû '||r::text); execute fait; perform pg_temp.refusee('eva',p,m); end if;
   execute defait; perform pg_temp.jamais('eva',p,m||' : retour à la normale'); perform pg_temp.ok(public.student_explo_finish('jeton-eva',p,70000)=r, m||' : la réponse a changé');
  end loop; end loop;
 -- situation normale : une pièce, une fois, même si la première réponse s’est perdue
 delete from public.zoo_explo_records where student_id=s; p := pg_temp.partie('eva','paris',70); perform public.student_explo_finish('jeton-eva',p,70000);
 r := public.student_explo_reward('jeton-eva',p,1); perform pg_temp.ok((r->>'gain')::int=1 and (r->>'deja')::int=0 and pg_temp.solde('eva')='6 v2', 'objectif '||r::text);
 r := public.student_explo_reward('jeton-eva',p,1); perform pg_temp.ok((r->>'gain')::int=0 and (r->>'deja')::int=1 and (r->>'version')::int=2 and pg_temp.solde('eva')='6 v2', 'objectif deux fois '||r::text);
 -- réponse arrivée dix minutes trop tard (réseau coupé, page quittée) : pas de record, la pièce de l’objectif reste due, une fois
 delete from public.zoo_explo_records where student_id=s; p := pg_temp.partie('eva','paris',600); r := public.student_explo_finish('jeton-eva',p,70000);
 perform pg_temp.ok(r='{"ok":false,"reason":"temps","gain":1}' and not exists(select 1 from public.zoo_explo_records where student_id=s), 'reprise tardive '||r::text);
 perform pg_temp.ok((public.student_explo_reward('jeton-eva',p,2)->>'gain')::int=1 and (public.student_explo_reward('jeton-eva',p,3)->>'gain')::int=0 and pg_temp.solde('eva')='7 v3', 'reprise payée '||pg_temp.solde('eva'));
 -- mais pas en ouvrant et finissant des parties à la chaîne : le serveur doit avoir vu passer au moins le temps minimum
 p := pg_temp.partie('eva','paris',2); r := public.student_explo_finish('jeton-eva',p,70000); perform pg_temp.ok(r->>'reason'='temps' and not r ? 'gain' and (public.student_explo_reward('jeton-eva',p,3)->>'gain')::int=0, 'partie de deux secondes payée '||r::text);
end $$;
select 'OK         : pièce de l’objectif : refusée dans les cinq situations, avant comme après la fin, pour toujours ; sinon versée une seule fois, même après une coupure' as controle;

-- 9. Sans la migration, la pièce de l’objectif passe par la sauvegarde habituelle (student_save_progress_v2, inchangée) : un gel arrivé pendant la partie la retire,
--    et la page ouverte pendant le gel ne peut pas la faire passer après le dégel. Même chose que pour les neuf autres jeux.
do $$ declare c uuid := 'cccccccc-0000-0000-0000-000000000001'; v bigint; a jsonb; begin
 update public.student_progress set progress=progress||'{"coins":5}', sync_version=1, practice=null where student_id='50000000-0000-0000-0000-000000000008'; select progress into a from public.student_progress where student_id='50000000-0000-0000-0000-000000000008';
 insert into public.zoo_class_mode(class_id,frozen) values (c,true);
 v := public.student_save_progress_v2('jeton-eva', a||'{"coins":6}', 1);
 perform pg_temp.ok((select progress=a and not coalesce(practice ? 'coins',false) from public.student_progress where student_id='50000000-0000-0000-0000-000000000008'), 'pièce de l’objectif gardée pendant un gel');
 delete from public.zoo_class_mode where class_id=c;
 perform pg_temp.ok(pg_temp.refuse(format('select public.student_save_progress_v2(%L,%L::jsonb,%s)','jeton-eva',a||'{"coins":6}',v)) and (select progress=a from public.student_progress where student_id='50000000-0000-0000-0000-000000000008'), 'pièce passée après le dégel');
end $$;
select 'OK         : pièce de l’objectif sans migration : protections habituelles de la sauvegarde, gel pendant la partie = aucune pièce, même après le dégel' as controle;
