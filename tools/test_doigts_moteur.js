/* « Je reconnais un nombre sur les doigts » et progression de maths en GS : règles pures, sans navigateur ni serveur.
   Lancer : node tools/test_doigts_moteur.js
   1) images : dix fichiers transparents, planches sources intactes ;
   2) parcours GS habituel : 28 étapes, doigts après « compter » à chaque palier, clés acceptées par le serveur (rangées avec « compter ») ;
   3) séries : nombres du palier, 1 et 10 présents, choix sans doublon ni piège, une seule tâche par question, étapes « d’un coup d’œil » ;
   4) pas de rattrapage : un palier déjà fini n’impose pas ses doigts ; un parcours réglé garde les siens ;
   5) CP : quatre étapes rangées avec l’addition, jamais « exercice donné », parcours à la carte ;
   6) GS, parcours réglé : une étape ajoutée attend le palier dont l’élève connaît les nombres ; aucun calcul écrit avant ;
   7) registre du Catalogue : une seule identité, plus « À venir » ;
   8) consignes : jamais la réponse dans la consigne de « combien » ni de « autant ». */
const A = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const R = path.join(__dirname, "..");
global.window = global;
try { require(path.join(R, "etapes.js")); } catch (e) {}
require(path.join(R, "gs-data.js")); require(path.join(R, "calcul", "engine.js")); require(path.join(R, "calcul", "doigts.js"));
const D = global.ZooGSData, E = global.CalcEngine, Z = global.ZooDoigts, REG = require(path.join(R, "catalogue-registre.js"));
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);
const rnd = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

/* ---------- 1 : images ---------- */
const SRC = { "Planche-A-1-2-3-4-5-7.png": 1, "Planche-B-6-8-9-10.png": 1 };
Object.keys(SRC).forEach(f => { const b = fs.readFileSync(path.join(R, "tools", "doigts", "sources", f)); A.ok(b.length > 200000, "planche source intacte : " + f); SRC[f] = crypto.createHash("sha256").update(b).digest("hex"); });
for (let i = 1; i <= 10; i++) {
  const b = fs.readFileSync(path.join(R, "img", "doigts", "doigts-" + i + ".png"));
  A.equal(b.slice(1, 4).toString(), "PNG"); A.ok(b[25] === 6 || (b[25] === 3 && b.includes(Buffer.from("tRNS"))), "fond transparent : doigts-" + i);
  A.ok(b.length > 12000 && b.length < 160000, "poids raisonnable : doigts-" + i + " (" + b.length + " octets)");
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  A.ok(h >= 500, "assez grande pour un écran net : " + h + " px de haut");
  A.ok(i <= 5 ? w < h * 1.25 : w > h * 1.1, "une main jusqu’à 5, deux mains ensuite : doigts-" + i + " (" + w + " × " + h + ")");
  A.equal(Z.src(i), "img/doigts/doigts-" + i + ".png?v=" + Z.VER);
}
A.ok(fs.existsSync(path.join(R, "img", "mains", "main-0.svg")), "le zéro garde sa représentation");
ok("dix images transparentes (1 à 5 : une main ; 6 à 10 : deux mains), planches sources gardées");

/* ---------- 2 : parcours GS habituel ---------- */
const cfg = D.calcConfig(null), its = D.calcPath(cfg), keys = its.map(x => x.step.key);
A.equal(its.length, 28);
const dg = its.filter(x => x.comp === "doigts");
A.deepEqual(dg.map(x => x.step.key), ["denombre-dg1", "denombre-dg2", "denombre-dg2f", "denombre-dg3", "denombre-dg3f"]);
A.deepEqual(dg.map(x => [x.step.lo, x.step.hi]), [[1, 3], [1, 5], [1, 5], [1, 10], [1, 10]]);
A.deepEqual(dg.map(x => x.step.flash || 0), [0, 0, 2500, 0, 3500], "le coup d’œil arrive après l’étape sans limite, jamais au premier palier");
[1, 2, 3].forEach(r => {
  const inR = its.filter(x => x.step.range === r && !x.step.eq).map(x => x.comp), last = inR.lastIndexOf("denombre"), first = inR.indexOf("doigts");
  A.ok(first === last + 1 && inR.indexOf("compare") > first, "palier " + r + " : les doigts juste après « compter », avant « comparer »");
});
keys.forEach(k => { A.match(k, /^[a-z]+-[a-z0-9-]{1,14}$/, "clé acceptée par le serveur : " + k); A.ok(["chiffres", "ordre", "denombre", "compare", "collec"].includes(k.split("-")[0]), "activité connue du serveur : " + k); });
A.equal(new Set(keys).size, keys.length, "aucune clé en double");
A.equal(D.calcKeyComp("denombre-dg3f"), "doigts"); A.equal(D.calcKeyComp("denombre-r3-4"), "denombre");
A.equal(cfg.doigts.seuil, cfg.denombre.seuil); A.equal(cfg.doigts.series, cfg.denombre.series);
const c2 = D.calcConfig({ calcul: { denombre: { seuil: 90, series: 3 }, doigts: { seuil: 50, series: 1 } } });
A.equal(c2.doigts.seuil, 90); A.equal(c2.doigts.series, 3);   /* la règle de réussite est celle de « compter » (rangement du serveur) */
A.equal(D.calcPath(D.calcConfig({ calcul: { doigts: { on: false } } })).length, 23, "activité éteinte = le parcours d’avant, à l’identique");
A.deepEqual(D.calcPath(D.calcConfig({ calcul: { doigts: { on: false } } })).map(x => x.step.key), keys.filter(k => !/-dg/.test(k)));
A.equal(D.calcPath(D.calcConfig({ calcul: { doigts: { flash: false } } })).length, 26, "sans les étapes « d’un coup d’œil »");
A.equal(D.calcStepLabel(dg[2].step), "Doigts · 1 à 5 · coup d’œil");
ok("parcours GS habituel : 28 étapes (23 + 5), clés rangées avec « compter », éteindre l’activité rend l’ancien parcours");

/* ---------- 3 : séries ---------- */
dg.forEach(x => {
  const st = x.step, seen = {}, kinds = {};
  for (let s = 1; s <= 60; s++) {
    [false, true].forEach(aid => {
      const qs = D.doigtsQs(st, 10, aid, rnd(s * 7 + (aid ? 1 : 0)));
      A.equal(qs.length, 10);
      qs.forEach((q, i) => {
        A.ok(q.t >= st.lo && q.t <= st.hi && q.t >= 1 && q.t <= 10, "nombre du palier");
        A.ok(q.opts.includes(q.t), "la bonne réponse est proposée"); A.equal(new Set(q.opts).size, q.opts.length, "choix sans doublon");
        q.opts.forEach(v => A.ok(v >= 1 && v <= st.hi, "choix dans les nombres du palier"));
        A.ok(q.opts.length >= 2 && q.opts.length <= 4);
        if (aid) A.ok(q.opts.length <= (st.n || 4) - 1 || q.opts.length === 2, "aide : un choix de moins");
        A.ok(["combien", "montre", "autant"].includes(q.kind));
        if (q.kind === "combien") A.deepEqual(q.opts, q.opts.slice().sort((a, b) => a - b), "nombres dans l’ordre (pas de piège de place)");
        if (q.kind === "autant") A.ok(typeof q.e === "string" && q.e.length > 0);
        if (st.flash) { A.equal(q.kind, "combien", "coup d’œil : une seule tâche"); A.equal(q.flash || 0, aid ? 0 : st.flash, "avec l’aide, les mains ne se cachent plus"); } else A.ok(!q.flash);
        if (i) A.ok(qs[i - 1].t !== q.t || st.hi <= 3, "pas deux fois de suite le même nombre");
        seen[q.t] = 1; kinds[q.kind] = 1;
      });
    });
  }
  for (let v = st.lo; v <= st.hi; v++) A.ok(seen[v], st.key + " : le nombre " + v + " est travaillé");
  if (!st.flash) A.deepEqual(Object.keys(kinds).sort(), ["autant", "combien", "montre"]);
  const one = D.buildCalcSeries(st, cfg, false), k10 = one.qs.map(q => q.kind);
  A.equal(one.qs.length, cfg.doigts.questions);
  if (!st.flash) { A.equal(k10.filter(k => k === "combien").length, 5); A.equal(k10.filter(k => k === "montre").length, 3); A.equal(k10.filter(k => k === "autant").length, 2); A.deepEqual(k10, k10.slice().sort((a, b) => ["combien", "montre", "autant"].indexOf(a) - ["combien", "montre", "autant"].indexOf(b)), "les questions du même type se suivent"); }
  const few = D.buildCalcSeries(st, D.calcConfig({ calcul: { doigts: { questions: 4 } } }), false); A.equal(few.qs.length, 4);
});
ok("séries : nombres du palier (1 et 10 compris), choix variés sans doublon, une tâche par question, coup d’œil = « combien » seulement");

/* ---------- 4 : pas de rattrapage ---------- */
const val = pred => { const st = {}; its.forEach(x => { if (pred(x)) st[x.step.key] = { val: "2026-11-20T08:00:00+00" }; }); return D.calcState(st); };
const liveKeys = (st, from, loose) => D.calcLive(st, its, from, loose).map(x => x.step.key);
A.deepEqual(liveKeys(val(() => false)), keys, "débutant : tout le parcours");
const old1 = x => x.step.range === 1 && x.comp !== "doigts", n1 = its.filter(old1).length;
let st1 = val(old1);   /* palier 1 à 3 fini avant l’arrivée de l’activité */
A.ok(!liveKeys(st1).includes("denombre-dg1") && liveKeys(st1).includes("denombre-dg2"), "palier fini : ses doigts ne sont pas rattrapés, ceux du palier suivant sont proposés");
A.equal(its[D.calcCurrent(st1, its)].step.key, "chiffres-r2-2");
A.equal(D.calcSummary(st1, its, [], null).total, 27); A.equal(D.calcSummary(st1, its, [], null).done, n1);
let st2 = val(x => x.step.range === 1 && ["chiffres", "ordre", "denombre"].includes(x.comp));   /* en cours de palier 1 : les doigts sont la suite normale */
A.equal(its[D.calcCurrent(st2, its)].step.key, "denombre-dg1");
let st3 = val(x => x.step.range === 1 && x.comp !== "doigts" || x.step.key === "chiffres-r2-2");
A.ok(!liveKeys(st3).includes("denombre-dg1"));
let st4 = val(x => x.comp !== "doigts");   /* parcours fini avant l’activité : rien à refaire */
A.equal(D.calcCurrent(st4, its), -1); A.equal(D.calcSummary(st4, its, [], null).total, 23); A.equal(D.calcSummary(st4, its, [], null).done, 23);
A.ok(D.calcRadar(cfg, st4, [], 1).every(a => a.k !== "doigts"), "pas de branche vide sur la toile");
A.equal(D.calcRadar(cfg, val(() => false), [], 0.5).length, 6);
let st5 = val(x => x.step.key === "denombre-dg1" || (x.step.range === 1 && x.comp !== "doigts"));
A.ok(liveKeys(st5).includes("denombre-dg1"), "une étape validée reste comptée"); A.equal(D.calcSummary(st5, its, [], null).done, n1 + 1);
A.ok(liveKeys(st1, null, true).includes("denombre-dg1"), "parcours réglé : après les nombres du palier 1 à 3, son bloc des doigts");
A.ok(!liveKeys(st3, null, true).includes("denombre-dg1") && liveKeys(st3, null, true).includes("denombre-dg2"), "parcours réglé : palier dépassé, pas de rattrapage non plus");
let st6 = val(x => x.step.range <= 2 && x.comp !== "doigts");   /* parcours réglé où le bloc des doigts vient après les nombres */
A.ok(!liveKeys(st6).includes("denombre-dg2"), "parcours habituel : palier fini, pas de rattrapage");
A.ok(liveKeys(st6, null, true).includes("denombre-dg2") && liveKeys(st6, null, true).includes("denombre-dg2f"), "parcours réglé : le bloc des doigts du palier en cours reste à faire");
A.ok(liveKeys(st1, "denombre-dg1").includes("denombre-dg1"), "départ posé par l’enseignant sur cette étape : gardée");
ok("pas de rattrapage : palier fini = doigts non imposés ; total, toile et étape en cours cohérents ; parcours réglé respecté");

/* ---------- 5 : CP ---------- */
const X = E.XLEVELS.doigts;
A.deepEqual(X.map(l => l.id), ["qg5", "qg5f", "qg10", "qg10f"]);
A.deepEqual(X.map(l => [l.lo, l.cap, l.flash || 0]), [[1, 5, 0], [1, 5, 2500], [1, 10, 0], [1, 10, 3500]]);
X.forEach(l => {
  A.match(l.id, /^[a-z0-9_-]{1,20}$/); A.deepEqual(E.wire("doigts", l.id), { activity: "addition", level: l.id }); A.deepEqual(E.unwire("addition", l.id), { act: "doigts", id: l.id });
  A.equal(E.levelInfo("doigts", l.id).label, l.label); A.equal(E.xPalier(l.cap), l.cap === 5 ? 0 : 1, "rangée dans le palier de ses nombres");
  A.ok(l.animal && l.animal.e && l.animal.e.codePointAt(0) < 0x1F9A5, "animal lisible sur un ancien iPad : " + l.animal.e);
});
A.equal(new Set(X.map(l => l.animal.e)).size, 4);
A.ok(E.PATH_EXTRA.includes("doigts")); A.ok(!E.CAHIER_ACTS.doigts, "jamais « exercice donné » en classe (le serveur ne connaît pas ces étapes pour cela)");
A.ok(!E.pathFor({}, "e1", "c1", false, "cp"), "aucun réglage = programme habituel, sans l’activité");
const cpPath = E.pathFor({ students: { e1: { steps: ["nombres", "doigts", "addition"] } } }, "e1", "c1", false, "cp");
A.deepEqual(Array.from(cpPath), ["nombres", "doigts", "addition"]);
{ const prog = {}, seq = []; for (let i = 0; i < 12; i++) { const s = E.mission({}, prog, cpPath, null).next; if (!s) break; seq.push(s.act + ":" + s.id); prog[s.act + ":" + s.id] = { ok: 1 }; }
  A.deepEqual(seq.slice(0, 8), ["nombres:n0", "doigts:qg5", "doigts:qg5f", "addition:a0", "nombres:n1", "doigts:qg10", "doigts:qg10f", "addition:a1"]);
  A.ok(!seq.slice(8).some(k => /^doigts/.test(k)), "plus de doigts après 10"); }
{ const prog = {}, seq = []; for (let i = 0; i < 6; i++) { const s = E.mission({}, prog, null, null).next; seq.push(s.act); prog[s.act + ":" + s.id] = { ok: 1 }; } A.ok(!seq.includes("doigts"), "parcours CP habituel inchangé"); }
ok("CP : quatre étapes (1 à 5, 1 à 10, puis d’un coup d’œil), rangées avec l’addition, seulement dans un parcours qui les demande");

/* ---------- 6 : GS, parcours réglé ---------- */
A.deepEqual(E.GS_SPANS, [[1, 3], [1, 5], [0, 10]]);
A.equal(E.gsBand({ lo: 1, cap: 3 }, 0), 0); A.equal(E.gsBand({ lo: 1, cap: 5 }, 0), 1); A.equal(E.gsBand({ lo: 0, cap: 5 }, 0), 2, "le zéro attend le palier où il est présenté");
A.equal(E.gsBand({ lo: 0, cap: 10 }, 1), 2); A.equal(E.gsBand({ lo: 11, cap: 16 }, 2), 3, "au-delà de 10 : après les paliers de GS"); A.equal(E.gsBand({ lo: 20, cap: 29 }, 5), 5);
function native(gs, loose) { return D.calcLive(D.calcState(gs), its, null, loose).map(it => { const o = { act: "gs", id: it.step.key, label: D.calcStepLabel(it.step), band: it.step.range - 1 }; if (it.comp === "doigts") o.slot = "doigts"; return o; }); }
function play(paths, done) {
  const pa = E.pathFor(paths, "e1", "c1", false, "gs"), gs = {}, prog = {}, seq = [], loose = !!pa && !pa.plain;
  if (done) its.forEach(x => { if (done(x)) gs[x.step.key] = { val: "x" }; });
  for (let i = 0; i < 200; i++) { const m = E.gradeMission("gs", {}, prog, pa, null, native(gs, loose), gs, Date.now(), null), s = m.next; if (!s) { seq.blocked = !!m.blocked; break; } seq.push(s.act === "gs" ? s.id : s.act + ":" + s.id); if (s.act === "gs") gs[s.id] = { val: "x" }; else prog[s.act + ":" + s.id] = { ok: 1 }; }
  return seq;
}
const lina = play({});
A.deepEqual(Array.from(lina), keys, "parcours habituel : les 28 étapes dans l’ordre, aucun calcul écrit");
const noe = play({ classes: { c1: { steps: ["nombres", "addition", "soustraction", "resous"] } } });
const firstCalc = noe.findIndex(k => /^(addition|soustraction|resous):/.test(k)), lastNum3 = noe.lastIndexOf("denombre-r3-4");
A.ok(firstCalc > noe.indexOf("collec-r3"), "premier calcul écrit après tous les nombres jusqu’à 9 (avant : dès le palier 1 à 3)");
A.ok(lastNum3 >= 0 && firstCalc > lastNum3);
noe.forEach((k, i) => { const m = /^(addition|soustraction):(.+)$/.exec(k); if (m) A.ok((E.levelInfo(m[1], m[2]).cap || 0) <= 10, "aucun calcul au-delà de 10 en GS : " + k); });
A.ok(noe.includes("addition:a0") && noe.includes("soustraction:s0"), "les premiers calculs restent proposés, à leur place");
A.ok(noe.blocked, "la suite (calculs au-delà de 10) attend : rien d’inadapté n’est proposé");
A.ok(!noe.some(k => /-dg/.test(k)), "parcours réglé sans les doigts : ils ne sont pas imposés");
const sam = play({ students: { e1: { steps: ["nombres", "doigts", "cubes", "voisin", "compare"] } } });
A.ok(sam.indexOf("denombre-dg1") > sam.indexOf("denombre-r1-3") && sam.indexOf("denombre-dg1") < sam.indexOf("chiffres-r2-2"), "parcours réglé avec les doigts : leur bloc à chaque palier");
A.ok(sam.indexOf("cubes:qc5") > sam.indexOf("chiffres-r2-2"), "les cubes de 1 à 5 attendent le palier 1 à 5 (avant : au palier 1 à 3)");
A.ok(sam.indexOf("cubes:qc10") > sam.indexOf("chiffres-r3-2"));
A.ok(!sam.some(k => /^doigts:/.test(k)), "en GS, les étapes du CP de l’activité ne font pas doublon");
const zoe = play({}, old1);
A.equal(zoe[0], "chiffres-r2-2"); A.ok(!zoe.includes("denombre-dg1")); A.equal(zoe.length, 27 - n1);
/* un palier réglé à la main dans la fiche (« Modifier », boucle propre à un palier) garde exactement ses étapes : choix explicite de l’enseignant pour cet élève et ce palier */
{
  const nat = native({}, false), keys = l => l.map(x => x.act + ":" + x.id), band = (pa, k) => keys((E.gradeBands("gs", {}, pa, null, nat).filter(b => b.key === k)[0] || { steps: [] }).steps.filter(x => x.act !== "gs"));
  const one = E.pathFor({ byStep: { students: { e1: { "gs:r2": ["nombres", "addition"] } } } }, "e1", "c1", true, "gs");
  A.deepEqual(band(one, "r2"), ["addition:a1", "addition:a2", "addition:ad10", "addition:a3", "addition:a4"], "activité ajoutée à un seul palier : jouée dans ce palier, comme avant");
  A.deepEqual(band(one, "r1").concat(band(one, "r3")), [], "et nulle part ailleurs");
  const P2 = { students: { e1: { steps: ["nombres", "addition"] } } };
  const whole = E.pathFor(P2, "e1", "c1", true, "gs");
  A.deepEqual(band(whole, "r1").concat(band(whole, "r2")), [], "parcours général : aucun calcul avant le palier 0 à 9");
  A.deepEqual(band(whole, "r3"), ["addition:a0", "addition:a1", "addition:a2", "addition:ad10", "addition:a3", "addition:a4"]);
  const off3 = E.pathFor(Object.assign({ byStep: { students: { e1: { "gs:r3": ["nombres"] } } } }, P2), "e1", "c1", true, "gs");
  A.deepEqual(band(off3, "r1").concat(band(off3, "r2"), band(off3, "r3")), [], "activité retirée du palier où elle est rangée : elle n’y est plus jouée, et ne revient pas plus tôt");
  const off2 = E.pathFor(Object.assign({ byStep: { students: { e1: { "gs:r2": ["nombres"] } } } }, P2), "e1", "c1", true, "gs");
  A.deepEqual(band(off2, "r2"), []); A.deepEqual(band(off2, "r3"), band(whole, "r3"), "modifier un palier ne change pas les autres : les calculs rangés au palier 0 à 9 y restent");
  const mix = E.pathFor(Object.assign({ byStep: { students: { e1: { "gs:r1": ["nombres", "addition", "cubes"] } } } }, P2), "e1", "c1", true, "gs");
  A.deepEqual(band(mix, "r1"), ["cubes:qc5"], "palier réglé à la main : l’activité qu’il ajoute y reste, celle du parcours général garde le palier de ses nombres");
  A.deepEqual(band(mix, "r3"), band(whole, "r3"));
}
ok("GS : parcours habituel sans calcul écrit ; parcours réglé = chaque étape au palier de ses nombres, premiers calculs après 0 à 9, rien au-delà de 10 ; palier réglé à la main inchangé");

/* ---------- 7 : registre du Catalogue ---------- */
const a = REG.ACTIVITIES["gs.doigts"];
A.ok(a && !a.status, "plus « À venir »"); A.deepEqual(a.refs.calcul, ["doigts"]); A.deepEqual(a.refs.gs, ["ccomp:doigts"]);
A.equal(Object.keys(REG.ACTIVITIES).filter(id => REG.ACTIVITIES[id].title === a.title).length, 1, "une seule identité");
A.equal(REG.BY_TITLE[a.title].id, "gs.doigts"); A.ok(REG.CCOMP.includes("doigts")); A.ok(!/^Bientôt/.test(REG.desc("gs.doigts")) && REG.desc("gs.doigts").length > 40);
const mod = REG.MODULES.filter(m => m.id === "nombres")[0], has = s => s.acts.some(x => (x.title || x) === a.title), fut = s => s.acts.some(x => x.title === a.title && x.status);
const gsB = mod.branches.filter(b => b.level === "gs")[0], cpB = mod.branches.filter(b => b.level === "cp")[0], ce1B = mod.branches.filter(b => b.level === "ce1")[0];
A.ok(gsB.steps.every(has) && !gsB.steps.some(fut), "dans chaque palier de GS, disponible");
A.deepEqual(cpB.steps.map(has), cpB.steps.map((s, i) => i < 2), "au CP : les deux premiers paliers (jusqu’à 10)"); A.ok(!ce1B.steps.some(has));
A.equal(REG.domain("gs.doigts"), "numeration");
ok("Catalogue : « Je reconnais un nombre sur les doigts » = une identité (gs.doigts), disponible, en GS et au début du CP");

/* ---------- 8 : consignes ---------- */
[["combien", 7], ["autant", 4]].forEach(([kind, t]) => { const q = { kind, t, opts: [t, 2], e: "🐢" }, k = Z.ask(q); A.ok(!/\d/.test(k.text) && k.num == null, "la consigne ne donne pas la réponse : " + kind); });
A.ok(!/\d/.test(Z.ask({ kind: "combien", t: 3, opts: [3, 4], flash: 2500 }).text));
const km = Z.ask({ kind: "montre", t: 8, opts: [8, 6, 9] }); A.equal(km.num, 8); A.ok(!/\d/.test(km.text));   /* « montre » : le nombre demandé est dit et écrit, c’est la question */
A.equal(Z.sayWhy(8), "Regarde : cinq et trois, ça fait huit."); A.equal(Z.sayWhy(3), "Regarde : trois."); A.equal(Z.sayWhy(10), "Regarde : cinq et cinq, ça fait dix.");
ok("consignes courtes, sans la réponse ; explication après une erreur : « cinq et trois, ça fait huit »");
console.log("\n" + n + " parties réussies");
