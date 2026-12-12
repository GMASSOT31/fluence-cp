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
      q.text = "Déplace " + names[level] + " pour prendre la pièce rouge."; return q;
    }
    opts = moves(level, from, q.occupied);
    if (!opts.length) { q.occupied = {}; opts = moves(level, from, {}); }
    target = pick(opts); q.goal = target; q.hints = [target];
    q.text = "Déplace " + names[level] + " jusqu’à la case au drapeau."; return q;
  }
  function render(host, q, guided, answer) {
    var board = document.createElement("div"), msg = document.createElement("p"), at = q.from, closed = false, started = Date.now(), hints = q.hints, buttons = [];
    var title = document.createElement("h3"); title.textContent = q.text + (q.sample ? " " + glyph[q.sample] : ""); host.appendChild(title);
    board.className = "chess-board"; board.setAttribute("role", "group"); board.setAttribute("aria-label", "Échiquier, côté blanc");
    msg.setAttribute("role", "status"); host.appendChild(board); host.appendChild(msg);
    function paint() {
      buttons.forEach(function (b, s) {
        b.firstChild.textContent = s === at ? glyph[q.piece] : q.occupied[s] ? "♟" : s === q.goal && q.from >= 0 ? "⚑" : "";
        b.setAttribute("aria-label", label(s) + (s === q.goal && q.from >= 0 && !q.occupied[s] && s !== at ? ", drapeau" : "") + (s === at ? ", " + names[q.piece] : q.occupied[s] === "ami" ? ", pièce amie" : q.occupied[s] === "cible" ? ", pièce à prendre" : ""));
        b.classList.toggle("chess-ally", q.occupied[s] === "ami");
        b.classList.toggle("chess-target", q.occupied[s] === "cible");
        b.classList.toggle("chess-hint", guided && hints.indexOf(s) >= 0);
      });
    }
    for (var y = 7; y >= 0; y--) {
      var rank = document.createElement("span"); rank.textContent = y + 1; board.appendChild(rank);
      for (var x = 0; x < 8; x++) (function (s, dark) {
        var b = document.createElement("button"); b.type = "button"; b.className = "chess-square" + (dark ? " dark" : ""); b.appendChild(document.createElement("span")); buttons[s] = b;
        b.addEventListener("click", function () {
          if (closed || s === at) return;
          var valid = hints.indexOf(s) >= 0;
          if (valid && q.steps === 2 && at === q.from) { at = s; hints = [q.goal]; msg.textContent = "Encore un saut !"; paint(); return; }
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
    for (var f = 0; f < 8; f++) { var tag = document.createElement("span"); tag.textContent = files[f]; board.appendChild(tag); }
    paint();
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
  var api = { lessons: lessons, moves: moves, make: make, label: label, render: render };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.ZooChess = api;
}(this));
