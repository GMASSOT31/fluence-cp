/* Introduction « LE ZOO DES SAVOIRS » (espace enseignant seulement).
   - Film précalculé intro/intro-v2.mp4 (5 s), joué tel quel. Fabrication : tools/intro-production/.
   - Jouée à chaque ouverture de l’espace enseignant, avec connexion ou session enregistrée.
     Jamais lors d’un changement d’onglet/de classe, ni pour un élève :
     enseignants.html appelle arm() dans le geste de connexion, cover() quand le mot de passe est accepté,
     go() quand le rôle est confirmé, cancel() sinon. L’espace se charge derrière le film.
   - À 4,65 s de lecture réelle, le voile s’efface en 350 ms sur l’espace enseignant ; à la fin il est retiré.
   - Jamais bloquante : film pas démarré à temps, lecture refusée ou erreur = l’espace s’affiche directement.
     Le film n’est pas téléchargé si l’introduction est désactivée ou si les animations sont réduites.
   - Mémoire sur l’appareil (localStorage « zoo_intro ») : la clé d’un compte est une empreinte de son adresse,
     l’adresse elle-même n’est pas gardée. Aucune table en base.
   Syntaxe ES5. */
(function(){
"use strict";
/* Interrupteur général. false = personne ne voit l’introduction à la connexion, sauf l’administrateur
   qui a coché « essai sur cet appareil ». À passer à true après l’accord de Gabriel. */
var GLOBAL_ON=true;
var VERSION="6";          /* version des fichiers (cache) */
var SEEN="v2";            /* historique ancien, ne bloque plus la lecture */
var SRC="intro/intro-v2.mp4?v="+VERSION;
var TABLET_SRC="intro/intro-v2-tablette.mp4?v="+VERSION;
function onIOS(){
 var n=window.navigator||{};
 return /iPad|iPhone|iPod/i.test(n.userAgent||"") || (/Mac/i.test(n.platform||"") && (n.maxTouchPoints||0)>1);
}
var KEY="zoo_intro";
var FADE_AT=4.65;         /* secondes de lecture réelle : début du fondu */
var FADE_MS=350;
var START_MS=3000;        /* le film doit avoir démarré avant ce délai, sinon l’espace s’affiche */
var COVER_MS=4000;        /* voile d’attente du rôle : jamais plus longtemps */
var STALL_MS=1400;        /* plus d’image qui avance : ne pas masquer l’espace */
var MAX_MS=9000;          /* garde-fou : jamais plus long */
var VOLUME=0.6;

/* ---------- mémoire (sur l’appareil, par compte) ---------- */
function hash(t){var a=2166136261,b=5381,i,c;for(i=0;i<t.length;i++){c=t.charCodeAt(i);a=((a^c)*16777619)>>>0;b=((b*33)^c)>>>0}return "c"+a.toString(36)+b.toString(36)}
function idOf(email){var e=String(email||"").trim().toLowerCase();return e?hash("zoo|"+e):""}
function load(){
 var d;try{d=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){d=null}
 if(!d||typeof d!=="object")d={};if(!d.acc||typeof d.acc!=="object")d.acc={};
 /* anciennes clés (adresses en clair) : retirées */
 var k,old=false;for(k in d.acc)if(k.indexOf("@")>=0){delete d.acc[k];old=true}
 if(old)store(d);
 return d;
}
function store(d){try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){}}
function acc(d,email){var k=idOf(email);if(!k)return {};if(!d.acc[k]||typeof d.acc[k]!=="object")d.acc[k]={};return d.acc[k]}
function reduced(){try{return !!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch(e){return false}}
function demo(){return !!window.ZOO_DEMO||/[?&]demo(=|&|$)/.test(location.search)}
function active(){return GLOBAL_ON||!!load().trial}
function prefs(email){var a=acc(load(),email);return {on:a.on!==false,seen:a.seen===SEEN,replay:a.replay===true}}
function setPrefs(email,p){var d=load(),a=acc(d,email);if("on" in p)a.on=!!p.on;if("replay" in p)a.replay=!!p.replay;store(d)}
function reset(email){var d=load(),a=acc(d,email);delete a.seen;store(d)}
function setTrial(on){var d=load();if(on)d.trial=1;else delete d.trial;store(d)}
function mark(email){var d=load(),a=acc(d,email);a.seen=SEEN;store(d)}
/* Faut-il jouer le film à cette connexion ? "v2" ou "" */
function decide(email){
 if(!idOf(email)||demo()||!active()||reduced())return "";
 var p=prefs(email);
 return p.on?"v2":"";
}

/* ---------- lecteur ---------- */
var S=null;      /* voile en cours : {box, video, t…} */
var armed=null;  /* connexion en cours : {id, email, video} */
function css(){
 if(document.getElementById("zooIntroCss"))return;
 var s=document.createElement("style");s.id="zooIntroCss";
 s.textContent="#zooIntro{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483600;background:#242321;overflow:hidden;opacity:1;transition:opacity "+FADE_MS+"ms linear}"+
 "#zooIntro.zi-out,#zooIntro.zi-wait{opacity:0;pointer-events:none}#zooIntro.zi-wait{transition:none}#zooIntro.zi-cover video{opacity:0}"+
 "#zooIntro video{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain;background:#242321;border:0}"+
 "#zooIntro .zo-bar{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 16px;padding-bottom:calc(14px + env(safe-area-inset-bottom))}"+
 "#zooIntro .zo-btn{min-height:44px;padding:10px 18px;border-radius:999px;border:1px solid #C9A45C;background:rgba(36,35,33,.82);color:#F7F5EF;font:600 16px/1.1 Figtree,system-ui,sans-serif;cursor:pointer;box-shadow:none}"+
 "#zooIntro .zo-btn:hover{background:#3a3835}"+
 "#zooIntro .zo-btn:focus{outline:3px solid #C9A45C;outline-offset:3px}";
 document.head.appendChild(s);
}
function makeVideo(){
 var v=document.createElement("video");
 v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");v.playsInline=true;
 v.preload="auto";v.controls=false;v.disablePictureInPicture=true;v.setAttribute("aria-hidden","true");
 v.defaultMuted=true;v.muted=true;v.setAttribute("muted","");
 v.src=onIOS()?TABLET_SRC:SRC;
 return v;
}
function drop(v){try{v.pause();v.removeAttribute("src");v.load()}catch(e){}}
function overlay(){
 css();
 var box=document.getElementById("zooIntro");
 if(!box){box=document.createElement("div");box.id="zooIntro";box.setAttribute("role","dialog");box.setAttribute("aria-label","Introduction du Zoo des Savoirs");document.body.appendChild(box)}
 box.className="";
 return box;
}
function clearTimers(s){for(var i=0;i<s.t.length;i++){clearTimeout(s.t[i]);clearInterval(s.t[i])}s.t=[]}
/* À la sortie : le titre principal de la page reçoit le focus */
function focusTitle(){try{var h=document.getElementById("pageTitle")||document.querySelector("h1");if(h){if(!h.hasAttribute("tabindex"))h.setAttribute("tabindex","-1");h.focus({preventScroll:true})}}catch(e){}}
/* Retire le voile tout de suite (Passer, Échap, fin du film, échec) */
function close(result){
 if(!S)return;
 var s=S;S=null;clearTimers(s);
 if(s.video)drop(s.video);
 if(s.box.parentNode)s.box.parentNode.removeChild(s.box);
 if(!s.cover){
  if(s.email&&(result==="film"||result==="passe"))mark(s.email);
  if(s.started)focusTitle();
  if(s.done)try{s.done(result)}catch(e){}
 }
}
/* Fondu de 350 ms vers l’espace, puis retrait */
function fade(){
 if(!S||S.fading||S.cover)return;
 var s=S;s.fading=true;s.box.className="zi-out";
 s.t.push(setTimeout(function(){if(S===s)close("film")},FADE_MS));
}
function start(o){
 o=o||{};
 if(S&&!S.cover)return;
 if(S)close();
 var box=overlay(),v=o.video||makeVideo();
 box.className="zi-wait";box.setAttribute("aria-hidden","true");
 S={box:box,video:v,t:[],done:o.done,email:o.email||"",cover:false,started:false};
 var s=S;
 var bar=document.createElement("div");bar.className="zo-bar";
 var snd=document.createElement("button");snd.type="button";snd.className="zo-btn";snd.textContent="🔊 Activer le son";
 snd.onclick=function(){try{var m=!v.muted;v.muted=m;if(!m){v.volume=VOLUME;var p=v.play();if(p&&p.catch)p.catch(function(){v.muted=true;snd.textContent="🔊 Activer le son"})}snd.textContent=m?"🔊 Activer le son":"🔇 Couper le son"}catch(e){v.muted=true;snd.textContent="🔊 Activer le son"}};
 var sk=document.createElement("button");sk.type="button";sk.className="zo-btn";sk.textContent="Passer";sk.setAttribute("aria-label","Passer l’introduction");
 sk.onclick=function(){if(S===s)close("passe")};
 bar.appendChild(snd);bar.appendChild(sk);
 if(v.parentNode!==box)box.insertBefore(v,box.firstChild);box.appendChild(bar);
 snd.disabled=sk.disabled=true;
 var lastTime=0,lastProgress=Date.now();
 function fail(){if(S===s&&!s.fading)close("rien")}
 v.onended=function(){if(S===s)close("film")};
 v.onerror=fail;
 function watch(){
  if(S!==s||s.fading)return;
  var t=v.currentTime,now=Date.now();
  if(t>lastTime){
   lastTime=t;lastProgress=now;
   if(!s.started){
    s.started=true;box.className="";box.removeAttribute("aria-hidden");box.setAttribute("aria-modal","true");
    snd.disabled=sk.disabled=false;try{sk.focus()}catch(e){}
   }
   if(t>=FADE_AT)fade();
  }else if(s.started&&now-lastProgress>=STALL_MS)fail();
 }
 v.ontimeupdate=watch;
 s.t.push(setInterval(watch,40));
 try{v.currentTime=0}catch(e){}
 v.muted=true;
 var p;try{p=v.play()}catch(e){fail();return}
 if(p&&p.then)p.then(function(){},fail);
 s.t.push(setTimeout(function(){if(!(v.currentTime>0))fail()},START_MS));
 s.t.push(setTimeout(function(){if(S===s)close(v.currentTime>=FADE_AT?"film":"rien")},MAX_MS));
}
document.addEventListener("keydown",function(e){
 if(!S||S.cover)return;
 if(e.key==="Escape"||e.keyCode===27){if(S.started)e.preventDefault();close(S.started?"passe":"rien");return}
 if(!S.started&&!S.box.contains(e.target)){close("rien");return}
 if(e.key==="Tab"||e.keyCode===9){
  var controls=S.box.querySelectorAll("button");if(controls.length===2){e.preventDefault();controls[document.activeElement===controls[0]?1:0].focus()}
 }
});
/* Le chargement n'intercepte jamais une action dans l’espace sous-jacent. */
document.addEventListener("click",function(e){if(S&&!S.started&&!S.box.contains(e.target))cancel()},true);
window.addEventListener("pagehide",cancel);
window.addEventListener("popstate",cancel);
document.addEventListener("visibilitychange",function(){if(document.hidden)cancel()});

/* ---------- déroulé de la connexion ---------- */
/* Dans le geste de connexion : le film n’est demandé que s’il doit être joué. Lecture muette aussitôt mise en pause
   (les navigateurs acceptent ensuite de le relancer sans nouveau geste). */
function arm(email){
 cancel();
 if(!decide(email))return;
 var v=makeVideo(),box=overlay();box.className="zi-wait";box.setAttribute("aria-hidden","true");box.appendChild(v);armed={id:idOf(email),email:email,video:v,box:box};
 try{var p=v.play();if(p&&p.then)p.then(function(){if(armed&&armed.video===v&&!armed.go){v.pause();try{v.currentTime=0}catch(e){}}},function(){})}catch(e){}
}
/* Mot de passe accepté : attente transparente du rôle, sans bloquer l’espace. */
function cover(){
 if(!armed||S)return;
 var cb=overlay();cb.className="zi-wait";cb.setAttribute("aria-hidden","true");S={box:cb,t:[],cover:true};
 S.t.push(setTimeout(function(){cancel()},COVER_MS));
}
/* Rôle enseignant confirmé : le film part, l’espace continue de se charger dessous */
function go(email,role){
 var a=armed;armed=null;
 if(role!=="teacher"&&role!=="admin"){if(a){drop(a.video);rm(a.box)}cancel();return}
 if(!a||a.id!==idOf(email)){if(a){drop(a.video);rm(a.box)}cancel();auto(email,role);return}
 autoTried=true;a.go=true;
 start({video:a.video,email:email});
}
function rm(b){try{if(b&&b.parentNode&&(!S||S.box!==b))b.parentNode.removeChild(b)}catch(e){}}
/* Session gardée : un essai par ouverture de page, y compris si le film a déjà été vu. */
var autoTried=false;
function auto(email,role){
 if(autoTried||S||armed||(role!=="teacher"&&role!=="admin"))return;
 autoTried=true;
 if(decide(email))start({email:email});
}
function cancel(){
 if(armed){drop(armed.video);rm(armed.box);armed=null}
 if(S){var s=S;S=null;clearTimers(s);if(s.video)drop(s.video);if(s.box&&s.box.parentNode)s.box.parentNode.removeChild(s.box)}
}

/* ---------- rubrique des réglages ---------- */
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function check(label,on,fn){var l=el("label","zi-check"),i=document.createElement("input");i.type="checkbox";i.checked=on;i.style.cssText="display:inline;width:auto;margin-right:8px";i.onchange=function(){fn(i.checked)};l.appendChild(i);l.appendChild(document.createTextNode(label));l.style.cssText="display:block;margin:10px 0;cursor:pointer";return l}
function btn(label,fn,cls){var b=el("button",cls||"secondary",label);b.type="button";b.onclick=fn;return b}
/* box : conteneur ; ctx : {email, role} ; renvoie true si la rubrique est visible pour ce compte */
function mount(box,ctx){
 if(!box)return false;
 var admin=ctx.role==="admin",email=ctx.email;
 while(box.firstChild)box.removeChild(box.firstChild);
 if(demo()||(!admin&&!active()))return false;
 var p=prefs(email),msg=el("p","muted");msg.setAttribute("role","status");
 function say(t){msg.textContent=t}
 box.appendChild(check("Activer l’introduction",p.on,function(v){setPrefs(email,{on:v})}));
 var row=el("div","actions");row.appendChild(btn("🎬 Revoir l’introduction",function(){say("");play({done:function(r){say(r==="rien"?"Le film n’a pas pu démarrer : l’espace s’ouvre directement.":"")}})},""));box.appendChild(row);
 box.appendChild(el("p","muted",reduced()?"Votre appareil demande de réduire les animations : l’introduction ne se lance pas à la connexion.":"Le film se lance à chaque ouverture, même si vous êtes déjà connecté. Vous pouvez le passer. Le son est coupé au départ."));
 if(admin){
  var a=el("div","zi-admin");a.style.cssText="margin-top:18px;padding-top:14px;border-top:1px dashed var(--line,#ccc)";
  a.appendChild(el("h3",null,"Essais de l’administrateur"));
  if(!GLOBAL_ON)a.appendChild(check("Essai : jouer l’introduction à mes connexions sur cet appareil",!!load().trial,function(v){setTrial(v);say(v?"Essai activé sur cet appareil. Déconnectez-vous puis reconnectez-vous pour le voir.":"Essai arrêté.")}));
  a.appendChild(el("p","muted",GLOBAL_ON?"Pour tous les enseignants : activée.":"Pour tous les enseignants : pas encore activée (elle attend votre accord). Les autres enseignants ne voient ni l’introduction ni cette rubrique."));
  box.appendChild(a);
 }
 box.appendChild(msg);
 return true;
}
/* Lecture à la demande (réglages) : ne touche pas à l’historique */
function play(o){if(S)return;o=o||{};start({done:o.done})}

window.ZooIntro={auto:auto,arm:arm,cover:cover,go:go,cancel:cancel,play:play,decide:decide,prefs:prefs,setPrefs:setPrefs,reset:reset,setTrial:setTrial,mount:mount,active:active,playing:function(){return !!S},GLOBAL_ON:GLOBAL_ON,SEEN:SEEN};
})();
