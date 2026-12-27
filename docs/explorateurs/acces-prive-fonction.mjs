/* PROPOSITION, NON DÉPLOYÉE. Fonction serveur (Supabase Edge Function, « explorateurs-photos ») qui donne à un élève autorisé
   des adresses TEMPORAIRES vers les photos d’une carte privée. Elle vit ici, et pas dans supabase/functions/, pour que rien ne la déploie.

   Pourquoi elle existe : un élève n’a pas de compte Supabase, seulement un jeton de session du Zoo. L’espace de stockage privé ne peut donc
   pas le reconnaître, et une fonction SQL ne sait pas signer une adresse. Cette fonction vérifie le jeton et l’autorisation en base
   (zoo_explo_photos_signables), puis demande au stockage une signature de TTL secondes.

   Règles : aucune clé dans ce fichier (SUPABASE_SERVICE_ROLE_KEY est fournie par Supabase à l’exécution) ; aucun journal ; réponse jamais gardée
   en cache ; tous les refus rendent la même liste vide ; seule l’origine du site est acceptée par les navigateurs.
   Limite honnête : une adresse signée marche pour quiconque l’a, jusqu’à la fin de son délai, même si l’autorisation est retirée entre-temps.
   Essai : node tools/test_explorateurs_prive_fonction.js (lancé avec la vraie base locale par sh tools/sql/run_explorateurs_acces.sh). */
export const TTL = 120, ORIGINE = "https://zoodelecture.fr", ESPACE = "explorateurs-prive";

export async function repond(req, env, fetcher) {
  const tetes = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Origin": ORIGINE, "Access-Control-Allow-Headers": "content-type, apikey", "Access-Control-Allow-Methods": "POST", "Vary": "Origin" };
  const rend = (photos, code) => new Response(JSON.stringify({ photos, secondes: TTL }), { status: code || 200, headers: tetes });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: tetes });
  if (req.method !== "POST") return rend([], 405);
  try {
    const texte = await req.text(); if (texte.length > 500) return rend([]);
    const q = JSON.parse(texte);
    if (!q || typeof q.jeton !== "string" || !/^[0-9a-f]{64}$/.test(q.jeton) || typeof q.carte !== "string" || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(q.carte)) return rend([]);
    const cle = env.SUPABASE_SERVICE_ROLE_KEY, base = env.SUPABASE_URL, appel = (chemin, corps) => fetcher(base + chemin, { method: "POST", headers: { "Content-Type": "application/json", apikey: cle, Authorization: "Bearer " + cle }, body: JSON.stringify(corps) });
    const r = await appel("/rest/v1/rpc/zoo_explo_photos_signables", { p_token: q.jeton, p_map: q.carte }); if (!r.ok) return rend([]);
    const liste = await r.json(); if (!Array.isArray(liste) || !liste.length) return rend([]);
    const s = await appel("/storage/v1/object/sign/" + ESPACE, { expiresIn: TTL, paths: liste.map(p => p.path) }); if (!s.ok) return rend([]);
    const signes = {}; for (const x of await s.json()) if (x && x.path && x.signedURL && !x.error) signes[x.path] = base + "/storage/v1" + x.signedURL;
    return rend(liste.filter(p => signes[p.path]).map(p => ({ id: p.id, objet: p.objet, note: p.note, adresse: signes[p.path] })));
  } catch (e) { return rend([]); }   // jamais de détail : une erreur ne doit rien apprendre
}
if (globalThis.Deno && globalThis.Deno.serve) globalThis.Deno.serve(req => repond(req, { SUPABASE_URL: Deno.env.get("SUPABASE_URL"), SUPABASE_SERVICE_ROLE_KEY: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") }, fetch));
