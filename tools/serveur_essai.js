/* Faux site local des essais : « python3 -m http.server » sur tools/test-site (ou un autre dossier). Aucun compte, aucune base.

   pret(srv, port)        l’essai a lancé lui-même le serveur : attendre qu’il réponde.
                          - S’il s’arrête avant de répondre (port déjà pris par un autre essai…), l’essai ÉCHOUE avec un message clair.
                            Avant, « await once(srv.stdout, "data") » n’aboutissait jamais et Node sortait avec le code 0 :
                            la suite passait pour réussie sans avoir rien contrôlé.
                          - Le journal du serveur (une ligne par fichier servi, sur la sortie d’erreur) est lu au fur et à mesure.
                            Avant, personne ne le lisait : au bout d’environ 600 fichiers servis le tuyau était plein, le serveur se
                            figeait et la page suivante ne finissait jamais de se charger (essai du record des Explorateurs).
   suivre(srv)            seulement la lecture du journal, pour les essais qui attendent le serveur autrement.
   lancer(port, dossier)  pour les essais qui demandaient de lancer le serveur à la main : s’il répond déjà sur ce port
                          (procédure manuelle des en-têtes), il est réutilisé ; sinon il est lancé puis arrêté avec l’essai. */
const { spawn } = require("node:child_process"), http = require("node:http"), path = require("node:path");

function suivre(srv) {
  srv.journal = "";
  if (srv.stderr) srv.stderr.on("data", d => { if (srv.journal.length < 4000) srv.journal += d; });
  return srv;
}

function pret(srv, port) {
  suivre(srv);
  return new Promise((ok, ko) => {
    let fini = false;
    const refus = quoi => { if (fini) return; fini = true;
      ko(new Error("Faux site local : le serveur du port " + port + " " + quoi + " (port déjà pris par un autre essai ?)" + (srv.journal ? "\n" + srv.journal.trim().split("\n").slice(-2).join("\n") : ""))); };
    if (!srv.stdout) return refus("n’a pas de sortie à lire : le lancer avec « -u » et une sortie standard");
    srv.stdout.once("data", () => { if (!fini) { fini = true; srv.stdout.resume(); ok(srv); } });
    srv.once("error", e => refus("n’a pas pu être lancé : " + e.message));
    srv.once("exit", code => setTimeout(() => refus("s’est arrêté avant de répondre (code " + code + ")"), 50));
  });
}

function repond(port) {
  return new Promise(res => {
    const r = http.get({ host: "127.0.0.1", port, path: "/", timeout: 1500 }, x => { x.resume(); res(true); });
    r.on("error", () => res(false)); r.on("timeout", () => { r.destroy(); res(false); });
  });
}

async function lancer(port, dossier) {
  if (await repond(port)) return { deja: true, stop() {} };
  const srv = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", dossier || path.join(__dirname, "test-site")], { stdio: ["ignore", "pipe", "pipe"] });
  const stop = () => { try { srv.kill(); } catch (e) {} };
  process.on("exit", stop);
  await pret(srv, port);
  srv.unref(); srv.stdout.unref(); srv.stderr.unref();   /* l’essai se termine tout seul ; le serveur est arrêté à la sortie */
  return { deja: false, stop };
}

module.exports = { pret, suivre, lancer, repond };
