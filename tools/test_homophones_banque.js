/* « Je distingue les homophones » : contrôle automatique des 19 banques de phrases (homophones-banque.js).
   Règles pures, aucun navigateur, aucun serveur :   node tools/test_homophones_banque.js

   Ce que l’essai prouve :
   B1 19 familles, identifiants uniques et stables, dans l’ordre du cahier des charges ;
   B2 chaque famille : 2 à 4 formes distinctes, une astuce par forme, une règle, un repère de niveau, des exemples contrastés (une par forme) ;
   B3 au moins 24 phrases par famille et 456 en tout, numéros uniques (identifiants stables « famille:numéro ») ;
   B4 chaque phrase : un seul trou, une bonne réponse qui existe, une ponctuation finale, des types exacts, une difficulté 1 ou 2 ;
   B5 aucune phrase en double (ni dans une famille ni entre deux familles) ;
   B6 équilibre : chaque forme a sa part de phrases (au moins la moitié d’un partage égal, jamais moins de 6) ;
   B7 la phrase complétée s’écrit bien (majuscule en début de phrase, apostrophe sans espace, terminaisons collées) et la bonne
      réponse ne se devine pas par la seule majuscule ; apostrophes typographiques partout ;
   B8 les exemples du cahier des charges sont dans la banque, avec la bonne réponse attendue. */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const B = require(path.join(__dirname, "..", "homophones-banque.js"));
const H = require(path.join(__dirname, "..", "homophones.js"));

let fails = 0, n = 0;
function cas(id, label, fn) {
  n++;
  try { fn(); console.log("  ✓ " + id + " " + label); }
  catch (e) { fails++; console.log("  ✗ " + id + " " + label + "\n      " + String(e && e.stack || e).split("\n").slice(0, 6).join("\n      ")); }
}
const F = B.FAMILIES;
const ORDER = ["et-est", "son-sont", "a-a", "on-ont", "mes-mais", "ou-ou", "ses-ces", "ce-se", "e-er", "la-la", "dont-donc", "si-sy", "ni-ny",
  "sans-sen", "peu-peut", "quel-quelle", "leur-leurs", "tout-tous", "quand-quant"];
const FORMS = {
  "et-est": ["et", "est"], "son-sont": ["son", "sont"], "a-a": ["a", "à"], "on-ont": ["on", "on n’", "ont"], "mes-mais": ["mes", "mais", "met", "m’est"],
  "ou-ou": ["ou", "où"], "ses-ces": ["ses", "ces", "c’est", "s’est"], "ce-se": ["ce", "se"], "e-er": ["é", "er", "ait"], "la-la": ["la", "là", "l’a"],
  "dont-donc": ["dont", "d’on", "donc"], "si-sy": ["si", "s’y"], "ni-ny": ["ni", "n’y"], "sans-sen": ["sans", "s’en"], "peu-peut": ["peu", "peut", "peux"],
  "quel-quelle": ["qu’elle", "quelle", "quel"], "leur-leurs": ["leur", "leurs"], "tout-tous": ["tout", "tous"], "quand-quant": ["qu’en", "quand", "quant"] };
// Exemples du cahier des charges : [famille, phrase, bonne forme].
const CAHIER = [
  ["et-est", "Nous avons du pain __ du fromage.", "et"], ["et-est", "Cette histoire __ drôle.", "est"],
  ["son-sont", "Hugo plie __ manteau.", "son"], ["son-sont", "Mes cousins __ arrivés.", "sont"],
  ["a-a", "Zoé __ un chat.", "a"], ["a-a", "Elle va __ la piscine.", "à"],
  ["on-ont", "Demain, __ partira tôt.", "on"], ["on-ont", "__ a jamais vu ce film.", "on n’"], ["on-ont", "Mes voisins __ deux vélos.", "ont"],
  ["mes-mais", "Je lave __ baskets.", "mes"], ["mes-mais", "Il fait froid, __ je sors.", "mais"], ["mes-mais", "Elle __ son bonnet.", "met"], ["mes-mais", "Ce nom __ familier.", "m’est"],
  ["ou-ou", "Thé __ chocolat ?", "ou"], ["ou-ou", "__ vas-tu ?", "où"],
  ["ses-ces", "Lina a rangé __ affaires.", "ses", "ex"], ["ses-ces", "Regarde __ nuages !", "ces"], ["ses-ces", "__ amusant.", "c’est"], ["ses-ces", "Il __ trompé.", "s’est"],
  ["ce-se", "__ chien aboie.", "ce"], ["ce-se", "Il __ coiffe.", "se"],
  ["e-er", "Il a termin__ son dessin.", "é"], ["e-er", "Il veut termin__ son dessin.", "er"], ["e-er", "Il termin__ son dessin chaque soir.", "ait"],
  ["la-la", "__ porte est ouverte.", "la"], ["la-la", "Pose-le __.", "là"], ["la-la", "Sa clé, il __ retrouvée.", "l’a"],
  ["dont-donc", "Voici le livre __ je parle.", "dont"], ["dont-donc", "Il revient __ ne sait où.", "d’on"], ["dont-donc", "Il est tard, __ je rentre.", "donc"],
  ["si-sy", "J’irai __ tu viens.", "si"], ["si-sy", "Elle aime ce parc et elle __ promène.", "s’y"],
  ["ni-ny", "Je ne veux __ pommes ni poires.", "ni"], ["ni-ny", "La route est fermée : il __ va pas.", "n’y"],
  ["sans-sen", "Il boit son thé __ sucre.", "sans"], ["sans-sen", "Cette histoire, elle __ souvient.", "s’en"],
  ["peu-peut", "Il reste __ de farine.", "peu"], ["peu-peut", "Elle __ venir.", "peut"], ["peu-peut", "Tu __ entrer.", "peux"],
  ["quel-quelle", "Il souhaite __ vienne.", "qu’elle"], ["quel-quelle", "__ couleur préfères-tu ?", "quelle"], ["quel-quelle", "__ chemin prenons-nous ?", "quel"],
  ["leur-leurs", "Ils préparent __ valise.", "leur"], ["leur-leurs", "Ils préparent __ valises.", "leurs"], ["leur-leurs", "Je __ parle.", "leur"],
  ["tout-tous", "J’ai __ compris !", "tout"], ["tout-tous", "Nous jouons __ les samedis.", "tous"],
  ["quand-quant", "Je ne voyage __ été.", "qu’en"], ["quand-quant", "__ reviendras-tu ?", "quand"], ["quand-quant", "__ à toi, je t’écoute.", "quant"]];

console.log("« Je distingue les homophones » : banque de phrases");
cas("B1", "19 familles, identifiants uniques, ordre du cahier des charges", () => {
  assert.equal(F.length, 19);
  assert.deepEqual(F.map(f => f.id), ORDER);
  assert.equal(new Set(F.map(f => f.id)).size, 19);
  F.forEach(f => assert.match(f.id, /^[a-z]+-[a-z]+$/, f.id));
  assert.deepEqual(H.IDS, ORDER, "le moteur lit le même ordre");
});
cas("B2", "formes, astuces, règle, repère de niveau, exemples contrastés", () => {
  F.forEach(f => {
    assert.deepEqual(f.forms.map(x => x.w), FORMS[f.id], f.id + " : formes");
    assert.ok(f.forms.length >= 2 && f.forms.length <= 4, f.id);
    f.forms.forEach(x => { assert.equal(typeof x.tip, "string"); assert.ok(x.tip.length >= 12 && /[.!]$/.test(x.tip), f.id + " astuce de " + x.w); });
    assert.ok(typeof f.rule === "string" && f.rule.length >= 30 && f.rule.length <= 220, f.id + " : règle courte");
    assert.ok(["CE1", "CE2", "CM1", "CM2"].indexOf(f.lvl) >= 0, f.id + " : repère de niveau");
    assert.ok(typeof f.name === "string" && f.name.indexOf(" / ") > 0);
    const seen = new Set();
    f.ex.forEach(e => { assert.equal(H.check(f, e[1], e[0]), "", f.id + " exemple " + e[1]); seen.add(e[0]); });
    assert.equal(seen.size, f.forms.length, f.id + " : un exemple par forme");
    assert.ok(H.sayRule(f).length > 20, f.id + " : astuce dite par la voix");
  });
});
cas("B3", "24 phrases au moins par famille, 456 en tout, numéros uniques", () => {
  let total = 0;
  F.forEach(f => {
    assert.ok(f.items.length >= 24, f.id + " : " + f.items.length + " phrases");
    assert.equal(new Set(f.items.map(r => r[0])).size, f.items.length, f.id + " : numéros uniques");
    total += f.items.length;
  });
  assert.ok(total >= 456, "total " + total);
  console.log("      " + total + " phrases");
});
cas("B4", "chaque phrase : types, un seul trou, une bonne réponse, ponctuation finale", () => {
  F.forEach(f => f.items.forEach(r => {
    const id = f.id + ":" + r[0];
    assert.equal(r.length, 4, id);
    assert.ok(Number.isInteger(r[0]) && r[0] > 0, id + " numéro");
    assert.ok(Number.isInteger(r[1]) && r[1] >= 0 && r[1] < f.forms.length, id + " bonne réponse");
    assert.ok(r[2] === 1 || r[2] === 2, id + " difficulté");
    assert.equal(typeof r[3], "string", id);
    assert.equal(H.check(f, r[3], r[1]), "", id + " : " + r[3]);
    assert.equal(r[3].split("__").length, 2, id + " un seul trou");
    assert.equal(r[3], H.norm(r[3]), id + " : texte déjà normalisé");
    assert.ok(r[3].length <= 80, id + " : phrase courte (" + r[3].length + ")");
  }));
});
cas("B5", "aucune phrase en double", () => {
  const seen = new Map();
  F.forEach(f => f.items.forEach(r => {
    const k = r[3].toLowerCase();
    assert.ok(!seen.has(k), f.id + ":" + r[0] + " = " + seen.get(k) + " : " + r[3]);
    seen.set(k, f.id + ":" + r[0]);
  }));
  // phrase complétée unique aussi (deux trous différents ne donnent pas la même phrase)
  const full = new Map();
  F.forEach(f => f.items.forEach(r => {
    const k = H.filled(r[3], f.forms[r[1]].w).toLowerCase();
    assert.ok(!full.has(k), f.id + ":" + r[0] + " complète = " + full.get(k));
    full.set(k, f.id + ":" + r[0]);
  }));
});
cas("B6", "équilibre entre les formes", () => {
  F.forEach(f => {
    const per = f.forms.map(() => 0);
    f.items.forEach(r => per[r[1]]++);
    const fair = f.items.length / f.forms.length;
    per.forEach((c, i) => assert.ok(c >= Math.max(6, fair / 2), f.id + " : « " + f.forms[i].w + " » n’a que " + c + " phrases"));
    assert.equal(H.bankInfo(H.scope(null), f.id).miss.length, 0);
  });
});
cas("B7", "phrase complétée bien écrite ; apostrophes typographiques", () => {
  assert.equal(H.filled("__ a jamais vu ce film.", "on n’"), "On n’a jamais vu ce film.");
  assert.equal(H.filled("Ici, __ est jamais en retard.", "on n’"), "Ici, on n’est jamais en retard.");
  assert.equal(H.filled("Il a termin__ son dessin.", "é"), "Il a terminé son dessin.");
  assert.equal(H.filled("D’__ viens-tu ?", "où"), "D’où viens-tu ?");
  assert.equal(H.filled("__ amusant.", "c’est"), "C’est amusant.");
  assert.equal(H.filled("Ce jour-__, il neigeait.", "là"), "Ce jour-là, il neigeait.");
  assert.equal(H.filled("C’est trop chaud : __ touche pas !", "n’y"), "C’est trop chaud : n’y touche pas !");
  assert.equal(H.filled("Voici mon dessin : __ penses-tu ?", "qu’en"), "Voici mon dessin : qu’en penses-tu ?");
  assert.equal(H.filled("Ma balle ? Je __ cherche partout.", "la"), "Ma balle ? Je la cherche partout.");
  F.forEach(f => {
    const txt = JSON.stringify(f);
    assert.ok(txt.indexOf("'") < 0, f.id + " : apostrophe droite");
    f.items.forEach(r => {
      const s = H.filled(r[3], f.forms[r[1]].w);
      assert.ok(s.indexOf("__") < 0 && !/\s{2}/.test(s) && !/’\s/.test(s), f.id + ":" + r[0] + " → " + s);
      assert.match(s, /^[A-ZÀ-Ý]/, f.id + ":" + r[0] + " commence par une majuscule : " + s);
    });
    // en début de phrase, plusieurs formes restent possibles à l’œil : les tuiles sont toujours en minuscules
    f.forms.forEach(x => assert.equal(H.formLabel(x), H.formLabel(x).toLowerCase(), f.id));
  });
});
cas("B8", "les exemples du cahier des charges sont dans la banque", () => {
  CAHIER.forEach(c => {
    const f = F.find(x => x.id === c[0]);
    if (c[3] === "ex") {   // gardé comme exemple (réponse montrée) ; la question a reçu un contexte qui impose la réponse
      const e = f.ex.find(x => x[1] === c[1]);
      assert.ok(e, c[0] + " : exemple « " + c[1] + " » absent");
      assert.equal(f.forms[e[0]].w, c[2], c[1]);
      return;
    }
    const r = f.items.find(x => x[3] === c[1]);
    assert.ok(r, c[0] + " : « " + c[1] + " » absent");
    assert.equal(f.forms[r[1]].w, c[2], c[1]);
  });
  // « ses / ces » : toute phrase en « ses » parle du corps, de la famille ou dit « propres » ; toute phrase en « ces » montre (-là, là-haut, Regarde, À qui)
  const sc = F.find(x => x.id === "ses-ces");
  sc.items.filter(r => r[1] === 0).forEach(r => assert.match(r[3], /propres|yeux|pattes|cheveux|parents|petits-enfants/, "ses-ces:" + r[0] + " : possession pas imposée : " + r[3]));
  sc.items.filter(r => r[1] === 1).forEach(r => assert.match(r[3], /-là|là-haut|Regarde|À qui/, "ses-ces:" + r[0] + " : désignation pas imposée : " + r[3]));
  assert.equal(sc.items.find(r => r[0] === 1)[3], "Lina a rangé __ propres affaires, pas celles de son frère.");
  assert.equal(F.find(x => x.id === "tout-tous").items.find(r => r[0] === 22)[3], "Mes amis sont __ venus.");
});
console.log(fails ? "\n" + fails + " ÉCHEC(S) sur " + n + " cas" : "\nTOUT EST BON : " + n + " cas");
process.exit(fails ? 1 : 0);
