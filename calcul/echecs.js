/* Initiation CP : exercices autonomes, pas un moteur de partie complète. */
(function (root) {
  "use strict";
  var files = "ABCDEFGH", glyph = { tour: "♜", fou: "♝", dame: "♛", roi: "♚", pion: "♟", cavalier: "♞" };
  var names = { tour: "la tour", fou: "le fou", dame: "la dame", roi: "le roi", pion: "le pion", cavalier: "le cavalier" };
  var back = ["tour", "cavalier", "fou", "dame", "roi", "fou", "cavalier", "tour"];
  function label(s) { return files[s % 8] + (1 + Math.floor(s / 8)); }
  function moves(piece, from, occupied) {
    var out = [], x = from % 8, y = Math.floor(from / 8);
    for (var to = 0; to < 64; to++) {
      if (to === from || occupied[to] === "ami") continue;
      var dx = to % 8 - x, dy = Math.floor(to / 8) - y, a = Math.abs(dx), b = Math.abs(dy);
      if (piece === "pion") {
        if ((dy === 1 && (a === 0 && !occupied[to] || a === 1 && occupied[to] === "cible")) ||
            (dy === 2 && a === 0 && y === 1 && !occupied[from + 8] && !occupied[to])) out.push(to);
        continue;
      }
      if (piece === "cavalier") { if (a * b === 2) out.push(to); continue; }
      if (piece === "roi") { if (a <= 1 && b <= 1) out.push(to); continue; }
      if (!(piece !== "fou" && (!a || !b) || piece !== "tour" && a === b)) continue;
      var inc = (dx === 0 ? 0 : dx > 0 ? 1 : -1) + (dy === 0 ? 0 : dy > 0 ? 8 : -8), free = true;
      for (var at = from + inc; at !== to; at += inc) if (occupied[at]) { free = false; break; }
      if (free) out.push(to);
    }
    return out;
  }
  function paths(from, to, occupied) {
    return moves("cavalier", from, occupied).filter(function (hop) { return moves("cavalier", hop, occupied).indexOf(to) >= 0; });
  }
  function make(level, i, rng) {
    rng = rng || Math.random;
    function pick(a) { return a[Math.floor(rng() * a.length)]; }
    var all = Array.apply(null, Array(64)).map(function (_, k) { return k; });
    var q = { from: -1, occupied: {}, goal: -1, steps: 1, hints: [] }, from, opts, target;
    if (level === "reperage") {
      q.goal = pick(all); q.hints = [q.goal]; q.text = "Touche la case " + label(q.goal) + "."; return q;
    }
    if (level === "placement") {
      var p = pick(Object.keys(names)), fixed = p === "pion" ? [8, 9, 10, 11, 12, 13, 14, 15] : all.slice(0, 8).filter(function (s) { return back[s] === p; });
      q.goal = fixed[0]; q.hints = fixed; q.text = "Montre une case de départ pour cette pièce blanche : " + names[p] + "."; q.sample = p;
      return q;
    }
    if (level === "traversee") { var pool = pawnPools[pawnOrder[i % 5]]; return pawnQuestion(pick(pool)).question; }
    if (!glyph[level]) throw new Error("Étape d’échecs inconnue");
    q.piece = level;
    from = pick(level === "pion" ? all.slice(8, 48) : all); q.from = from;
    if (i > 0) {
      var adjacent = moves("roi", from, {});
      var obstacle = pick(adjacent);
      q.occupied[obstacle] = "ami";
    }
    if (i === 4 && level === "cavalier") {
      opts = all.filter(function (s) { return s !== from && !q.occupied[s] && moves(level, from, q.occupied).indexOf(s) < 0 && paths(from, s, q.occupied).length; });
      q.goal = pick(opts); q.steps = 2; q.hints = paths(from, q.goal, q.occupied); q.text = "Rejoins le drapeau en deux sauts de cavalier."; return q;
    }
    if (i % 2) {
      opts = level === "pion" ? [from + 7, from + 9].filter(function (s) { return Math.abs(s % 8 - from % 8) === 1 && !q.occupied[s]; }) : moves(level, from, q.occupied);
      if (!opts.length) { q.occupied = {}; opts = level === "pion" ? [from + (from % 8 === 0 ? 9 : 7)] : moves(level, from, {}); }
      q.goal = pick(opts); q.occupied[q.goal] = "cible"; q.hints = [q.goal];
      q.text = "Déplace " + names[level] + " pour prendre la pièce entourée en rouge."; return q;
    }
    opts = moves(level, from, q.occupied);
    if (!opts.length) { q.occupied = {}; opts = moves(level, from, {}); }
    target = pick(opts); q.goal = target; q.hints = [target];
    q.text = "Déplace " + names[level] + " jusqu’à la case au drapeau."; return q;
  }
  function squareIndex(raw) {
    var s = String(raw).toUpperCase();
    return /^[A-H][1-8]$/.test(s) ? files.indexOf(s[0]) + (Number(s[1]) - 1) * 8 : -1;
  }
  var pawnPools = { go: ["B3 -> B4", "D2 -> D3", "F4 -> F5"], swap: ["A4 | C4", "H3 | F3", "D5 | B5"], take: ["D4 x E5", "G3 x F4", "B5 x C6"], cross: ["F6 >> F8", "C6 >> C8", "H6 >> H8"] };
  var pawnOrder = ["go", "swap", "take", "go", "cross"];
  function pawnQuestion(raw) {
    var m = /^([a-h][1-8])\s*(->|x|>>|\|)\s*([a-h][1-8])$/i.exec(raw.trim());
    if (!m) return null;
    var from = squareIndex(m[1]), to = squareIndex(m[3]), op = m[2], q = { piece:"pion", from:from, goal:to, occupied:{}, steps:1, hints:[to] }, kind;
    if (from < 8 || from >= 56) return null;
    if (op === "|") {
      if (from === to || Math.floor(from / 8) !== Math.floor(to / 8)) return null;
      kind = "swap"; q.pickPawn = to; q.goal = to + 8; q.occupied[from + 8] = "cible";
      q.text = "Un pion est bloqué. Touche le pion blanc qui peut avancer.";
    } else if (op === ">>") {
      if (from < 40 || from > 47 || to !== from + 16) return null;
      kind = "cross"; q.steps = 2; q.hints = [from + 8]; q.text = "Fais traverser ton pion. Avance d’une case, puis encore une.";
    } else if (op === "x") {
      q.occupied[to] = "cible";
      if (moves("pion", from, q.occupied).indexOf(to) < 0 || Math.abs(to % 8 - from % 8) !== 1) return null;
      kind = "take"; q.text = "Prends le pion entouré en rouge, une case en diagonale devant toi.";
    } else {
      if (to !== from + 8) return null;
      kind = "go"; q.text = "Avance ton pion d’une case tout droit, jusqu’au drapeau.";
    }
    return { value:label(from) + " " + op + " " + label(to), question:q, kind:kind };
  }
  /* Valeurs saisies par l'enseignant ; le même moteur contrôle la légalité au réglage et au jeu. */
  function custom(level, raw) {
    if (typeof raw !== "string" || raw.length > 100) return null;
    if (level === "traversee") return pawnQuestion(raw);
    var str = raw.trim().toLowerCase(), q = { from: -1, occupied: {}, goal: -1, steps: 1, hints: [] }, m;
    if (level === "reperage") {
      q.goal = squareIndex(str); if (q.goal < 0 || q.goal === 18) return null;
      q.hints = [q.goal]; q.text = "Touche la case " + label(q.goal) + ".";
      return { value: label(q.goal), question: q };
    }
    if (level === "placement") {
      if (!glyph[str] || !Object.prototype.hasOwnProperty.call(glyph, str)) return null;
      q.hints = str === "pion" ? [8, 9, 10, 11, 12, 13, 14, 15] : back.map(function (p, i) { return p === str ? i : -1; }).filter(function (i) { return i >= 0; });
      q.goal = q.hints[0]; q.sample = str; q.text = "Montre une case de départ pour cette pièce blanche : " + names[str] + ".";
      return { value: str, question: q };
    }
    if (!Object.prototype.hasOwnProperty.call(glyph, level)) return null;
    m = /^([a-h][1-8])\s*(->|x|>>|→)\s*([a-h][1-8])(?:\s*;\s*([a-h][1-8]))?$/.exec(str);
    if (!m) return null;
    q.piece = level; q.from = squareIndex(m[1]); q.goal = squareIndex(m[3]);
    if (q.from === q.goal || (level === "pion" && (q.from < 8 || q.from > 55))) return null;
    var block = m[4] && squareIndex(m[4]), mode = m[2] === "→" ? "->" : m[2];
    if (m[4]) { if (block === q.from || block === q.goal) return null; q.occupied[block] = "ami"; }
    if (mode === "x") q.occupied[q.goal] = "cible";
    var legal = moves(level, q.from, q.occupied);
    if (mode === ">>") {
      if (level !== "cavalier" || legal.indexOf(q.goal) >= 0) return null;
      q.hints = paths(q.from, q.goal, q.occupied); q.steps = 2;
      if (!q.hints.length) return null;
      q.text = "Rejoins le drapeau en deux sauts de cavalier.";
    } else {
      if (legal.indexOf(q.goal) < 0) return null;
      q.hints = [q.goal]; q.text = mode === "x" ? "Déplace " + names[level] + " pour prendre la pièce entourée en rouge." : "Déplace " + names[level] + " jusqu’à la case au drapeau.";
    }
    return { value: label(q.from) + " " + mode + " " + label(q.goal) + (m[4] ? " ; " + label(block) : ""), question: q };
  }
  function cleanItems(level, raw) {
    if (!raw || !Array.isArray(raw.chess) || raw.chess.length > 60) return null;
    var values = [], invalid = false;
    raw.chess.forEach(function (line) {
      var parsed = custom(level, line);
      if (!parsed) invalid = true; else if (values.indexOf(parsed.value) < 0) values.push(parsed.value);
    });
    return !invalid && values.length >= (level === "reperage" ? 5 : 1) ? { chess: values } : null;
  }
  function round(level, raw, rng) {
    rng = rng || Math.random;
    var own = cleanItems(level, raw), queue = [], out = [];
    if (level === "traversee") {
      var defined = own ? own.chess.map(pawnQuestion) : [], last = "";
      return pawnOrder.map(function (kind, i) {
        var pool = defined.filter(function (p) { return p.kind === kind; });
        if (!pool.length) pool = pawnPools[kind].map(pawnQuestion);
        if (i === 3 && pool.length > 1) pool = pool.filter(function (p) { return p.value !== last; });
        var item = pool[Math.floor(rng() * pool.length)]; last = i === 0 ? item.value : last;
        return item.question;
      });
    }
    if (!own && level === "reperage") {
      own = { chess: Array.apply(null, Array(64)).map(function (_, k) { return label(k); }).filter(function (_, k) { return k !== 18; }) };
    }
    for (var i = 0; i < 5; i++) {
      if (!own) { out.push(make(level, i, rng)); continue; }
      if (!queue.length) queue = own.chess.slice();
      out.push(custom(level, queue.splice(Math.floor(rng() * queue.length), 1)[0]).question);
    }
    return out;
  }
  var numbers = ["un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit"];
  function coordinate(s) { return { file: files[s % 8], rank: numbers[Math.floor(s / 8)] }; }
  function drawCub(square) {
    var cub = document.createElement("i");
    cub.className = "chess-cub"; cub.setAttribute("aria-hidden", "true");
    if (root.ZooCub && root.ZooCub.previewOutfit) root.ZooCub.previewOutfit(cub, "none");
    else cub.textContent = "🦁";
    square.appendChild(cub);
    square.classList.add("chess-found");
  }
  function render(host, q, guided, answer, opts) {
    opts = opts || {};
    var board = document.createElement("div"), msg = document.createElement("p"), at = q.from, closed = false, started = Date.now(), hints = q.hints, buttons = [], filesLabels = [], ranksLabels = [], missed = false, help = false;
    var doc = opts.locate && coordinate(q.goal);
    var prompt = doc ? "Où se cache le lionceau ? Trouve la case " + doc.file + ", " + doc.rank + "." : q.text;
    function repeat() { if (opts.speak) opts.speak(doc && missed ? "Suis la colonne " + doc.file + ". Touche la case sur la ligne " + doc.rank + "." : opts.practice && help ? (q.pickPawn == null ? "Essaie une case entourée." : "Touche le pion entouré.") : opts.practice && q.steps === 2 && at !== q.from ? q.piece === "pion" ? "Encore une case tout droit !" : "Encore un saut, jusqu’au drapeau !" : prompt); }
    var title = document.createElement("h3");
    title.textContent = doc ? label(q.goal) : q.text + (q.sample ? " " + glyph[q.sample] : "");
    title.className = doc ? "chess-coordinate" : "";
    if (!opts.demo) {
      host.appendChild(title);
      if (doc || opts.practice) {
        var replay = document.createElement("button"); replay.type = "button"; replay.className = "chess-audio secondary";
        replay.textContent = "🔊"; replay.setAttribute("aria-label", "Réécouter la consigne");
        replay.addEventListener("click", repeat);
        title.appendChild(replay);
      }
    }
    board.className = "chess-board"; board.setAttribute("role", opts.demo ? "img" : "group"); board.setAttribute("aria-label", "Échiquier, côté blanc");
    msg.setAttribute("role", "status"); msg.className = "chess-feedback"; host.appendChild(board); host.appendChild(msg);
    function paint() {
      buttons.forEach(function (b, s) {
        var isPiece = s === at || (q.pickPawn != null && (s === q.from || s === q.pickPawn && at === q.from));
        b.firstChild.textContent = isPiece ? glyph[q.piece || q.sample] : q.occupied[s] ? "♟\uFE0E" : s === q.goal && q.from >= 0 && q.pickPawn == null ? "⚑" : "";
        if (!opts.demo) b.setAttribute("aria-label", label(s) + (s === q.goal && q.from >= 0 && !q.occupied[s] && s !== at && q.pickPawn == null ? ", drapeau" : "") + (isPiece ? ", " + names[q.piece || q.sample] : q.occupied[s] === "ami" ? ", pièce amie" : q.occupied[s] === "cible" ? (s === q.goal ? ", pièce à prendre, entourée en rouge" : ", pion qui bloque") : ""));
        b.classList.toggle("chess-ally", s !== at && q.occupied[s] === "ami");
        b.classList.toggle("chess-target", s !== at && q.occupied[s] === "cible");
        /* Anneau rouge seulement sur la pièce à prendre (pas sur un obstacle ni sur un pion qui bloque). */
        b.classList.toggle("chess-capture", s !== at && q.occupied[s] === "cible" && s === q.goal);
        b.classList.toggle("chess-hint", (guided || help) && !doc && hints.indexOf(s) >= 0);
      });
    }
    function highlight(axis) {
      var col = q.goal % 8, row = Math.floor(q.goal / 8);
      if (axis === "column" || axis === "clear") {
        filesLabels[col].classList.toggle("chess-axis-on", axis !== "clear");
        buttons.forEach(function (b, s) { if (s % 8 === col) b.classList.toggle("chess-column", axis !== "clear"); });
      }
      if (axis === "rank" || axis === "clear") {
        ranksLabels[row].classList.toggle("chess-axis-on", axis !== "clear");
        buttons.forEach(function (b, s) { if (Math.floor(s / 8) === row) b.classList.toggle("chess-rank", axis !== "clear"); });
      }
    }
    for (var y = 7; y >= 0; y--) {
      var rank = document.createElement("span"); rank.textContent = y + 1; rank.className = "chess-axis"; ranksLabels[y] = rank; board.appendChild(rank);
      for (var x = 0; x < 8; x++) (function (s, dark) {
        var b = document.createElement(opts.demo ? "span" : "button"); if (!opts.demo) b.type = "button";
        b.className = "chess-square" + (dark ? " dark" : ""); b.appendChild(document.createElement("span")); buttons[s] = b;
        if (!opts.demo) b.addEventListener("click", function () {
          if (closed || s === at && q.pickPawn == null) return;
          var valid = hints.indexOf(s) >= 0;
          if (doc) {
            if (!valid) {
              missed = true; msg.textContent = "Suis la colonne " + doc.file + ", puis cherche la ligne " + label(q.goal).slice(1) + ".";
              highlight("column"); repeat(); return;
            }
            closed = true; highlight("clear"); drawCub(b); msg.textContent = "Tu as trouvé le lionceau !";
            if (opts.speak) opts.speak(msg.textContent);
            answer(!missed, Date.now() - started, msg); return;
          }
          if (valid && q.steps === 2 && at === q.from) {
            at = s; hints = [q.goal]; help = false; msg.textContent = q.piece === "pion" ? "Encore une case tout droit !" : "Encore un saut !"; paint();
            if (opts.practice) repeat();
            return;
          }
          if (opts.practice) {
            if (!valid) {
              missed = help = true; msg.textContent = q.pickPawn == null ? "Essaie une case entourée." : "Touche le pion entouré."; paint(); repeat(); return;
            }
            closed = true; help = false;
            if (q.sample || q.piece) at = q.pickPawn == null ? s : q.goal;
            paint(); buttons[q.pickPawn == null ? s : q.goal].classList.add("chess-correct");
            var praise = q.piece === "pion" && q.steps === 2 ? "Ton pion a traversé ! Bravo !" : "Bien joué !";
            msg.textContent = "✓ " + praise;
            if (opts.speak) opts.speak(praise);
            answer(!missed, Date.now() - started, msg); return;
          }
          if (guided && !valid) { msg.textContent = "Essaie une case entourée."; return; }
          closed = true; if (valid && q.piece) { at = s; paint(); }
          msg.textContent = valid ? "Bien joué !" : "Pas tout à fait. La bonne case est entourée.";
          if (!valid) hints.forEach(function (k) { buttons[k].classList.add("chess-hint"); });
          answer(valid, Date.now() - started, msg);
        });
        board.appendChild(b);
      }(y * 8 + x, (x + y) % 2 === 0));
    }
    board.appendChild(document.createElement("span"));
    for (var f = 0; f < 8; f++) {
      var tag = document.createElement("span"); tag.textContent = files[f]; tag.className = "chess-axis"; filesLabels[f] = tag; board.appendChild(tag);
    }
    paint();
    if ((doc || opts.practice) && !opts.demo) repeat();
    return {
      show: highlight,
      reveal: function () { if (!closed) { closed = true; drawCub(buttons[q.goal]); } },
      guide: function () { help = true; paint(); },
      solve: function () { help = false; at = q.goal; paint(); buttons[q.goal].classList.add("chess-correct"); }
    };
  }
  var lessons = {
    reperage: "La lettre indique la colonne. Le chiffre indique la ligne. Par exemple, A1 est tout en bas à gauche.",
    placement: "Les pions blancs sont sur la ligne 2. Sur la ligne 1, de gauche à droite : tour, cavalier, fou, dame, roi, fou, cavalier, tour. La dame blanche est sur la case claire.",
    tour: "La tour va tout droit, sur une ligne ou une colonne. Elle ne saute pas par-dessus les pièces.",
    fou: "Le fou se déplace en diagonale. Il reste sur des cases de la même couleur et ne saute pas.",
    dame: "La dame se déplace tout droit ou en diagonale, aussi loin que le chemin est libre.",
    roi: "Le roi se déplace d’une case dans n’importe quel sens. Dans une partie, il ne peut pas aller sur une case attaquée.",
    pion: "Le pion avance tout droit vers les grands chiffres. Il peut avancer de deux cases depuis sa case de départ si la voie est libre. Il prend en diagonale, une case devant lui.",
    cavalier: "Le cavalier fait un L : deux cases dans un sens, puis une sur le côté. Lui seul peut sauter par-dessus les autres pièces."
  };
  function example(level) {
    if (level === "traversee") return {
      question:pawnQuestion("C3 -> C4").question,
      models:["C3 -> C4","A4 | C4","D4 x E5"].map(function (v) { return pawnQuestion(v).question; }),
      frames:[["Tu vas apprendre à faire traverser ton pion pour jouer à la bataille de pions.", 2300],
        ["Le pion avance tout droit d’une case si elle est libre.", 1800, null, "solve"],
        ["Un pion rouge bloque ce pion blanc. Alors je joue l’autre pion blanc.", 2400, 1, "guide"],
        ["Il peut avancer !", 900, null, "solve"],
        ["Pour prendre le pion entouré en rouge, j’avance d’une case en diagonale.", 2300, 2, "guide"],
        ["J’ai pris le pion rouge. À toi de jouer !", 1500, null, "solve"]]
    };
    var examples = {
      placement: ["tour", "Plaçons une tour blanche. Cherche les deux coins de la première ligne."],
      tour: ["B2 -> B5", "Regarde : la tour suit la même colonne, tout droit vers le drapeau."],
      fou: ["B2 -> E5", "Regarde : le fou suit une diagonale, sur des cases de la même couleur."],
      dame: ["D2 -> G5", "Ici, la dame prend la diagonale pour rejoindre le drapeau."],
      roi: ["D4 -> E5", "Ici, le roi va sur la case voisine, en diagonale."],
      pion: ["D2 x E3", "Pour prendre le pion entouré en rouge, notre pion avance d’une case en diagonale."],
      cavalier: ["B1 -> C3 ; B2", "Le cavalier fait deux cases vers le haut et une à droite. Il saute par-dessus le pion."]
    }, data = examples[level];
    return { question: custom(level, data[0]).question, frames: [[lessons[level], 2700], [data[1], 2300], ["Et voilà ! À toi de jouer.", 1400]] };
  }
  var api = { lessons: lessons, example: example, moves: moves, make: make, label: label, render: render, custom: custom, cleanItems: cleanItems, round: round };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ZooChess = api;
}(this));
