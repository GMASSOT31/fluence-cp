-- Aides communes des essais SQL locaux (base jetable) : à charger dans la même session psql que les essais qui s’en servent.
create or replace function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin
  begin execute sql; exception when others then raise notice 'OK  refus  : % (%)', label, sqlerrm; return; end;
  raise exception 'ECHEC : % aurait dû être refusé', label;
end $$;
create or replace function pg_temp.expect(cond boolean, label text) returns void language plpgsql as $$
begin if cond then raise notice 'OK         : %', label; else raise exception 'ECHEC : %', label; end if; end $$;
