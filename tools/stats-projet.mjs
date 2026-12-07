#!/usr/bin/env node
/* Bilan du projet : chiffres agrégés pour l'onglet admin « Bilan du projet » (enseignants.html).
   Usage : node tools/stats-projet.mjs . > stats-projet.json      (Node seul, aucune dépendance, aucun appel réseau)
   - git : mesuré dans l'historique du dépôt (il faut l'historique complet : `git fetch --unshallow` si le clone est partiel).
   - claudeCodeLocal : compteurs lus dans les sessions Claude Code de CET ordinateur (~/.claude/projects, dossiers dont le
     nom contient « fluence » ou « zoo » ; variable ZOO_FILTER="mot1,mot2" pour changer). AUCUN texte de conversation
     n'est gardé : seulement des nombres.
   - Les heures sont des ESTIMATIONS (plages de travail reconstituées), tout le reste est mesuré.
   - claudeAiConversations : valeur saisie à la main (variable CLAUDE_AI_CONVERSATIONS, 6 par défaut). */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const repo = path.resolve(process.argv[2] || ".");
const git = (...a) => execFileSync("git", ["-C", repo, ...a], { encoding: "utf8", maxBuffer: 1 << 28 });
const round1 = n => Math.round(n * 10) / 10;

/* Plages de travail : une nouvelle plage commence après `gapMin` minutes sans trace ; `padMin` minutes ajoutées par plage */
function sessions(times, gapMin, padMin) {
  const t = times.slice().sort((a, b) => a - b);
  let n = 0, ms = 0, start = null, prev = null;
  t.forEach(x => {
    if (prev === null || x - prev > gapMin * 60000) { if (prev !== null) ms += prev - start; start = x; n++; }
    prev = x;
  });
  if (prev !== null) ms += prev - start;
  return { sessions: n, hours: round1((ms + n * padMin * 60000) / 3600000) };
}
function mondayOf(day) {   /* "AAAA-MM-JJ" → lundi de la même semaine */
  const d = new Date(day + "T12:00:00Z"), k = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - k);
  return d.toISOString().slice(0, 10);
}

/* Jour, heure et jour de la semaine à l'heure française (les sessions en ligne enregistrent en heure universelle) */
const TZ = process.env.ZOO_TZ || "Europe/Paris";
const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short" });
function local(ts) {
  const p = {}; fmt.formatToParts(new Date(ts)).forEach(x => { p[x.type] = x.value; });
  return { day: p.year + "-" + p.month + "-" + p.day, hour: Number(p.hour), wd: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday) };
}

/* ---------- Git ---------- */
function gitStats() {
  if (git("rev-parse", "--is-shallow-repository").trim() === "true")
    process.stderr.write("Attention : historique partiel (clone « shallow »). Lancez `git fetch --unshallow` pour des chiffres complets.\n");
  /* date de l'auteur avec son fuseau : le jour et l'heure sont ceux de la personne qui a fait le commit */
  const rows = git("log", "--format=%aI|%P|%s").trim().split("\n").map(l => {
    const i = l.indexOf("|"), j = l.indexOf("|", i + 1);
    return { iso: l.slice(0, i), parents: l.slice(i + 1, j).split(" ").filter(Boolean).length, subject: l.slice(j + 1) };
  }).reverse();
  const days = new Set(), weeks = {}, hours = new Array(24).fill(0), perDayMap = {}, weekdays = new Array(7).fill(0), spans = {};
  let off = 0;
  rows.forEach(r => {
    const ts = Date.parse(r.iso), L = local(ts), day = L.day;
    r.day = day;
    days.add(day); perDayMap[day] = (perDayMap[day] || 0) + 1;
    const w = mondayOf(day); weeks[w] = (weeks[w] || 0) + 1;
    hours[L.hour]++; weekdays[L.wd]++;
    /* hors des heures de classe : samedi, dimanche, ou avant 8 h, ou à partir de 17 h */
    if (L.wd >= 5 || L.hour < 8 || L.hour >= 17) off++;
    const sp = spans[day] || (spans[day] = [ts, ts]); sp[0] = Math.min(sp[0], ts); sp[1] = Math.max(sp[1], ts);
  });
  rows.forEach(r => { r.iso = r.day + r.iso.slice(10); });
  /* tous les jours du premier au dernier, plus longue série de jours travaillés d'affilée */
  const perDay = []; let streak = 0, best = 0;
  for (let d = new Date(rows[0].day + "T12:00:00Z"); ; d.setUTCDate(d.getUTCDate() + 1)) {
    const k = d.toISOString().slice(0, 10), n = perDayMap[k] || 0;
    perDay.push({ day: k, commits: n });
    streak = n ? streak + 1 : 0; best = Math.max(best, streak);
    if (k >= rows[rows.length - 1].day) break;
  }
  const busiest = perDay.reduce((a, b) => b.commits > a.commits ? b : a);
  const longest = Object.keys(spans).reduce((a, k) => spans[k][1] - spans[k][0] > a.ms ? { day: k, ms: spans[k][1] - spans[k][0] } : a, { day: null, ms: 0 });
  /* toutes les semaines entre la première et la dernière, même vides */
  const perWeek = [], last = mondayOf(rows[rows.length - 1].iso.slice(0, 10));
  for (let d = new Date(mondayOf(rows[0].iso.slice(0, 10)) + "T12:00:00Z"); ; d.setUTCDate(d.getUTCDate() + 7)) {
    const k = d.toISOString().slice(0, 10);
    perWeek.push({ week: k, commits: weeks[k] || 0 });
    if (k >= last) break;
  }
  let added = 0, deleted = 0;
  git("log", "--shortstat", "--format=").split("\n").forEach(l => {
    const a = /(\d+) insertion/.exec(l), d = /(\d+) deletion/.exec(l);
    if (a) added += Number(a[1]); if (d) deleted += Number(d[1]);
  });
  /* lignes de code actuelles, fichiers suivis par git */
  const EXT = { html: "html", js: "js", mjs: "js", sql: "sql", py: "py", css: "css" }, lines = { html: 0, js: 0, sql: 0, py: 0, css: 0 };
  let vendorLines = 0;
  const files = git("ls-files", "-z").split("\0").filter(Boolean);
  files.forEach(f => {
    const lang = EXT[f.split(".").pop().toLowerCase()];
    if (!lang || f === "tools/stats-projet.mjs") return;
    try { const s = fs.readFileSync(path.join(repo, f), "utf8"); const n = s.split("\n").length - (s.endsWith("\n") ? 1 : 0); lines[lang] += n; if (f.startsWith("vendor/")) vendorLines += n; } catch (e) { /* fichier absent du disque */ }
  });
  const est = sessions(Object.keys(spans).length ? git("log", "--format=%at").trim().split("\n").map(x => Number(x) * 1000) : [], 45, 15);
  const total = Object.values(lines).reduce((a, b) => a + b, 0), own = total - vendorLines, kloc = own / 1000;
  const calendarDays = perDay.length, H_DAY = 7, H_WEEK = 35, H_EVENING = 2, PAGE = 50;
  return {
    calendarDays, commitsPerDay: perDay, commitsPerWeekday: weekdays, longestStreakDays: best,
    busiestDay: busiest, longestDay: { day: longest.day, hours: round1(longest.ms / 3600000) },
    offHours: { commits: off, percent: Math.round(off * 100 / rows.length), rule: "samedi, dimanche, avant 8 h ou à partir de 17 h (heure française)" },
    ownLinesOfCode: own, vendorLinesOfCode: vendorLines,
    /* équivalences : conventions écrites ici (journée de 7 h, semaine de 35 h, soirée de 2 h, 50 lignes par page) */
    equivalents: {
      hoursPerDay: H_DAY, hoursPerWeek: H_WEEK, hoursPerEvening: H_EVENING, linesPerPage: PAGE,
      workDays: Math.round(est.hours / H_DAY), fullTimeWeeks: round1(est.hours / H_WEEK), evenings: Math.round(est.hours / H_EVENING),
      fullTimeShare: Math.round(est.hours * 100 / (calendarDays / 7 * H_WEEK)),
      hoursPerActiveDay: round1(est.hours / days.size),
      pagesOfCode: Math.round(total / PAGE), pagesWritten: Math.round(added / PAGE), writtenPerKeptLine: round1(added / total)
    },
    /* ordre de grandeur d'un développement classique, sans assistant : modèle COCOMO de base (Boehm, 1981), projet « organique » */
    classicModel: { name: "COCOMO de base (Boehm, 1981), projet simple", formula: "2,4 × (milliers de lignes)^1,05", thousandLines: round1(kloc), personMonths: Math.round(2.4 * Math.pow(kloc, 1.05)), personYears: round1(2.4 * Math.pow(kloc, 1.05) / 12) },
    firstCommit: rows[0].iso.slice(0, 10), lastCommit: rows[rows.length - 1].iso.slice(0, 10),
    commits: rows.length, mergedPullRequests: rows.filter(r => r.parents > 1).length, activeDays: days.size,
    linesAdded: added, linesDeleted: deleted,
    linesOfCode: lines, linesOfCodeTotal: total,
    sqlFiles: files.filter(f => f.endsWith(".sql")).length,
    migrations: files.filter(f => /^supabase\/migrations\/.*\.sql$/.test(f)).length,
    estimatedHours: est.hours, workSessions: est.sessions,
    commitsPerWeek: perWeek, commitsPerHour: hours
  };
}

/* ---------- Étapes datées : première trace dans l'historique (fichier ajouté ou titre de commit) ---------- */
const MILESTONES = [
  { label: "Version locale du Zoo", first: true },
  { label: "Boutique et salle de jeux", grep: "boutique|bornes de jeux|Safari des animaux" },
  { label: "Comptes enseignants et élèves (Supabase)", file: "eleve.html" },
  { label: "Exercices d’écoute", grep: "exercices ÉCOUTER|J'écoute" },
  { label: "Audit de sécurité : codes faux comptés", file: "supabase/migrations/20261109*" },
  { label: "Labo du Zoo de Calcul", file: "labo-calcul.html" },
  { label: "Exercices d’écriture (dictée)", grep: "^Dictée" },
  { label: "Parcours par élève", grep: "parcours par élève" }
];
function milestones() {
  return MILESTONES.map(m => {
    const args = ["log", "--reverse", "--format=%aI", "--no-merges"];
    if (m.grep) args.push("-i", "-E", "--grep=" + m.grep);
    if (m.file) args.push("--diff-filter=A", "--", m.file);
    const d = git(...args).trim().split("\n")[0];
    return d ? { date: d.slice(0, 10), label: m.label } : null;
  }).filter(Boolean).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}

/* ---------- Sessions Claude Code de cet ordinateur : des compteurs, jamais de texte ---------- */
function claudeStats() {
  const root = path.join(os.homedir(), ".claude", "projects");
  const filt = (process.env.ZOO_FILTER || "fluence,zoo").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
  const out = { found: false, projectFolders: 0, sessions: 0, prompts: 0, userWords: 0, claudeReplies: 0, claudeWords: 0, toolCalls: 0,
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, estimatedActiveHours: 0, activeSessions: 0, firstActivity: null, lastActivity: null };
  let dirs = [];
  try { dirs = fs.readdirSync(root).filter(d => filt.some(f => d.toLowerCase().includes(f))); } catch (e) { return out; }
  const words = s => (String(s).match(/\S+/g) || []).length, times = [], seen = new Set(), ids = new Set();
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith(".jsonl")) read(p);
  });
  function read(file) {
    let any = false;
    fs.readFileSync(file, "utf8").split("\n").forEach(line => {
      if (!line) return;
      let o; try { o = JSON.parse(line); } catch (e) { return; }
      const m = o.message; if (!m || (o.type !== "user" && o.type !== "assistant")) return;
      any = true;
      if (o.sessionId) ids.add(o.sessionId);
      const ts = Date.parse(o.timestamp || ""); if (ts) times.push(ts);
      const parts = typeof m.content === "string" ? [{ type: "text", text: m.content }] : Array.isArray(m.content) ? m.content : [];
      if (o.type === "user") {
        /* un prompt = un message écrit par la personne (ni résultat d'outil, ni message technique) */
        if (o.isMeta || o.isSidechain || parts.some(c => c && c.type === "tool_result")) return;
        const text = parts.filter(c => c && c.type === "text").map(c => c.text || "").join(" ");
        if (!text.trim()) return;
        out.prompts++; out.userWords += words(text);
      } else {
        const text = parts.filter(c => c && c.type === "text").map(c => c.text || "").join(" ");
        if (text.trim()) { out.claudeReplies++; out.claudeWords += words(text); }
        out.toolCalls += parts.filter(c => c && c.type === "tool_use").length;
        /* une même réponse est écrite en plusieurs lignes : sa consommation n'est comptée qu'une fois */
        const u = m.usage, key = m.id || o.uuid;
        if (u && !seen.has(key)) {
          seen.add(key);
          out.tokens.input += Number(u.input_tokens) || 0; out.tokens.output += Number(u.output_tokens) || 0;
          out.tokens.cacheRead += Number(u.cache_read_input_tokens) || 0; out.tokens.cacheWrite += Number(u.cache_creation_input_tokens) || 0;
        }
      }
    });
    return any;
  }
  dirs.forEach(d => { try { walk(path.join(root, d)); } catch (e) { /* dossier illisible */ } });
  const est = sessions(times, 30, 2);
  times.sort((a, b) => a - b);
  out.found = times.length > 0; out.projectFolders = dirs.length; out.sessions = ids.size;
  out.estimatedActiveHours = est.hours; out.activeSessions = est.sessions;
  if (times.length) { out.firstActivity = new Date(times[0]).toISOString().slice(0, 10); out.lastActivity = new Date(times[times.length - 1]).toISOString().slice(0, 10); }
  return out;
}

const stats = {
  generatedAt: new Date().toISOString(),
  git: gitStats(),
  milestones: milestones(),
  claudeCodeLocal: claudeStats(),
  /* saisi à la main : conversations de conception, d'audit et de test menées sur claude.ai (hors Claude Code) */
  claudeAiConversations: { count: Number(process.env.CLAUDE_AI_CONVERSATIONS) || 6, label: "au moins 6 conversations de conception, audit et test sur claude.ai".replace("6", String(Number(process.env.CLAUDE_AI_CONVERSATIONS) || 6)) },
  /* saisi à la main : le travail se fait presque entièrement dans des sessions en ligne (claude.ai/code), qui ne laissent
     aucun fichier sur l'ordinateur. sessions = compté dans la liste des sessions du projet (mesuré le 07/12/2026) ;
     prompts = ESTIMATION : chaque mise en ligne demande au moins une demande et un accord de fusion, plus les réponses
     aux questions à choix, les retours d'essai et les corrections (environ 3,5 messages par mise en ligne). */
  claudeCloud: (() => {
    const sessionsCount = Number(process.env.CLAUDE_CLOUD_SESSIONS) || 31, perPr = Number(process.env.PROMPTS_PER_PR) || 3.5;
    const prs = Number(git("rev-list", "--count", "--merges", "HEAD").trim()), mid = Math.round(prs * perPr / 100) * 100;
    return { sessions: sessionsCount, estimatedPrompts: mid, estimatedPromptsLow: Math.round(prs * 2.5 / 100) * 100, estimatedPromptsHigh: Math.round(prs * 4.5 / 100) * 100, messagesPerMerge: perPr };
  })(),
  method: {
    prompts: "Demandes à Claude : estimation, environ 3,5 messages par mise en ligne (demande, réponses aux questions, retours d’essai, accord de publication). Sessions en ligne : comptées dans la liste des sessions du projet.",
    equivalents: "Équivalences : journée de 7 h, semaine à temps plein de 35 h, soirée de 2 h, 50 lignes par page. Les heures ne comptent que le travail autour des modifications enregistrées : ni la conception, ni les essais en classe, ni la rédaction des contenus (chiffre minimum).",
    classicModel: "Développement classique : ordre de grandeur donné par un modèle d’estimation connu (COCOMO, 1981) à partir du nombre de lignes écrites pour le projet, bibliothèques copiées exclues. C’est un repère, pas une mesure.",
    estimatedHours: "Commits regroupés en plages de travail : nouvelle plage après 45 minutes sans commit, 15 minutes ajoutées par plage.",
    claudeHours: "Messages regroupés en plages : nouvelle plage après 30 minutes sans message, 2 minutes ajoutées par plage.",
    scope: "Sessions Claude Code de cet ordinateur uniquement : chiffres minimum. Aucun texte de conversation n’est enregistré."
  }
};
process.stdout.write(JSON.stringify(stats, null, 1) + "\n");
