/* La fonction serveur qui signe les adresses des photos privées (docs/explorateurs/acces-prive-fonction.mjs, non déployée), essayée avec les VRAIES
   règles SQL sur la base locale jetable (PSQL_EXPLO, posé par sh tools/sql/run_explorateurs_acces.sh) et un faux service de stockage qui signe et
   expire. Ce que cet essai ne prouve pas : le comportement du vrai service de signature de Supabase. Données inventées. */
const A = require("node:assert/strict"), { execFileSync } = require("node:child_process"), crypto = require("node:crypto"), path = require("node:path");
const P = (process.env.PSQL_EXPLO || "").split(" "); if (!process.env.PSQL_EXPLO) { console.log("Lancer par : sh tools/sql/run_explorateurs_acces.sh"); process.exit(1); }
const q = s => "'" + String(s).replace(/'/g, "''") + "'", sql = s => execFileSync(P[0], P.slice(1).concat(["-qAt", "-v", "ON_ERROR_STOP=1", "-c", s]), { encoding: "utf8" }).trim();
const ENV = { SUPABASE_URL: "https://projet.invalid", SUPABASE_SERVICE_ROLE_KEY: "cle-fictive" }, A64 = "a".repeat(64), B64 = "b".repeat(64), SEC = "secret-fictif"; let temps = Date.now(), appels = [];
const signe = (p, fin) => crypto.createHmac("sha256", SEC).update(p + fin).digest("hex");
async function faux(url, o) {   /* PostgREST + Storage */
  appels.push(url); const u = new URL(url), corps = o.body ? JSON.parse(o.body) : null, J = (x, c) => new Response(JSON.stringify(x), { status: c || 200 });
  if (u.pathname.startsWith("/rest/v1/rpc/")) { if (o.headers.Authorization !== "Bearer cle-fictive") return J({}, 401); return J(JSON.parse(sql("set role service_role; select public." + u.pathname.slice(13) + "(" + q(corps.p_token) + "," + q(corps.p_map) + ")"))); }
  if (u.pathname === "/storage/v1/object/sign/explorateurs-prive" && o.method === "POST") return J(corps.paths.map(p => { const f = temps + corps.expiresIn * 1000; return { path: p, error: null, signedURL: "/object/sign/explorateurs-prive/" + p + "?fin=" + f + "&token=" + signe(p, f) }; }));
  const m = u.pathname.match(/^\/storage\/v1\/object\/(sign|public|authenticated)\/explorateurs-prive\/(.+)$/); if (!m || m[1] !== "sign") return J({ error: "refus" }, 400);
  const f = u.searchParams.get("fin"); return u.searchParams.get("token") === signe(m[2], f) && temps < +f ? new Response("image") : J({ error: "refus" }, 400);
}
(async () => {
  const { repond, TTL } = await import(path.join(__dirname, "..", "docs", "explorateurs", "acces-prive-fonction.mjs"));
  const va = async (c, o) => { const r = await repond(new Request("https://x.invalid", Object.assign({ method: "POST", body: typeof c === "string" ? c : JSON.stringify(c) }, o)), ENV, faux); return { r, j: await r.json() }; };
  const { r, j } = await va({ jeton: A64, carte: "famille-essai" });
  A.equal(j.photos.length, 1); A.deepEqual(j.photos[0].objet, [3, 4]); A.ok(TTL <= 300); A.match(r.headers.get("cache-control"), /no-store/); A.equal(r.headers.get("access-control-allow-origin"), "https://zoodelecture.fr"); A.ok(!JSON.stringify(j).includes("cle-fictive"));
  const ad = j.photos[0].adresse; A.equal((await faux(ad, {})).status, 200); A.equal((await faux(ad.replace("/sign/", "/public/"), {})).status, 400, "adresse directe"); A.equal((await faux(ad.replace(/token=.*/, "token=0"), {})).status, 400, "signature forgée"); A.equal((await faux(ad.replace(/fin=\d+/, "fin=" + (temps + 1e9)), {})).status, 400, "délai allongé");
  temps += TTL * 1000 + 1; A.equal((await faux(ad, {})).status, 400, "expirée");
  console.log("OK         : élève autorisé = adresses signées de " + TTL + " s ; adresse directe, forgée, prolongée ou expirée = refus");
  const vide = JSON.stringify({ photos: [], secondes: TTL }); appels = [];
  for (const c of [{ jeton: B64, carte: "famille-essai" }, { jeton: "c".repeat(64), carte: "famille-essai" }, { jeton: A64, carte: "absente" }, { jeton: A64, carte: "%" }, { jeton: "' or 1=1", carte: "famille-essai" }, {}, null, "{", "x".repeat(900)]) { const x = await va(c); A.equal(JSON.stringify(x.j), vide); A.equal(x.r.status, 200); }
  A.ok(!appels.some(u => /object\/sign/.test(u)), "rien n’est signé pour un refus");
  sql("update public.zoo_explo_map_grants set revoked_at = now() where student_id = '50000000-0000-0000-0000-000000000001'"); A.equal(JSON.stringify((await va({ jeton: A64, carte: "famille-essai" })).j), vide, "retirée");
  sql("update public.zoo_explo_map_grants set revoked_at = null where student_id = '50000000-0000-0000-0000-000000000001'; update public.app_settings set value = '{\"actif\": false}' where key = 'explo_prive'"); A.equal(JSON.stringify((await va({ jeton: A64, carte: "famille-essai" })).j), vide, "interrupteur éteint");
  A.equal((await repond(new Request("https://x.invalid"), ENV, faux)).status, 405); const panne = await repond(new Request("https://x.invalid", { method: "POST", body: JSON.stringify({ jeton: A64, carte: "famille-essai" }) }), ENV, () => { throw new Error("panne cle-fictive"); }); A.equal(await panne.text(), vide);
  console.log("OK         : autre élève, faux jeton, autorisation retirée, interrupteur éteint, demande forgée, panne = même réponse vide, rien de signé");
})().catch(e => { console.error(e); process.exitCode = 1; });
