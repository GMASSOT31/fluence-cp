/* Introduction cinématique « LE ZOO DES SAVOIRS » (espace enseignant seulement).
   - Film précalculé (intro/intro-longue.*, intro/intro-courte.*), image de secours intro/affiche.webp.
     Sources et fabrication : tools/intro-production/ (rien n’est calculé ni demandé à un service à la connexion).
   - Jouée seulement après une connexion tapée par l’enseignant (jamais au rechargement, au changement d’onglet,
     au renouvellement de session, ni pour un élève) : enseignants.html appelle arm() dans le geste de connexion,
     cover() quand le mot de passe est accepté, go() quand le rôle est confirmé, cancel() sinon.
   - Fréquence : 1re connexion sur cet appareil = version longue ; 1re connexion du jour = version courte ; sinon rien.
     Historique et préférences gardés sur l’appareil, par compte (localStorage « zoo_intro »), aucune table en base.
   - Toujours facultative : son refusé = film muet ; film qui ne démarre pas = image de secours ou rien.
   Syntaxe ES5. */
(function(){
"use strict";
/* Interrupteur général. false = personne ne voit l’introduction à la connexion, sauf l’administrateur
   qui a coché « essai sur cet appareil ». À passer à true après la validation artistique de Gabriel. */
var GLOBAL_ON=false;
var VERSION="3";
var DIR="intro/";
var FILMS={long:{mp4:"intro-longue.mp4",webm:"intro-longue.webm",max:9000,poster:2400},
           short:{mp4:"intro-courte.mp4",webm:"intro-courte.webm",max:4000,poster:1300},
           v2:{mp4:"intro-v2.mp4",max:8000,poster:2400}};   /* v2 : essai de l’admin seulement, jamais joué à la connexion */
var POSTER=DIR+"affiche.webp?v="+VERSION;
var KEY="zoo_intro";
var START_MS=1600;   /* le film doit avoir démarré avant ce délai, sinon image de secours */
var COVER_MS=6000;   /* voile noir d’attente : jamais plus longtemps */
var VOLUME=0.6;      /* volume raisonnable pour une salle de classe */

/* ---------- préférences et historique (sur l’appareil, par compte) ---------- */
function load(){try{var d=JSON.parse(localStorage.getItem(KEY)||"{}");if(!d||typeof d!=="object")d={};if(!d.acc||typeof d.acc!=="object")d.acc={};return d}catch(e){return {acc:{}}}}
function store(d){try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){}}
function idOf(email){return String(email||"").trim().toLowerCase()}
function acc(d,email){var k=idOf(email);if(!k)return {};if(!d.acc[k]||typeof d.acc[k]!=="object")d.acc[k]={};return d.acc[k]}
function today(){var n=new Date();return n.getFullYear()+"-"+("0"+(n.getMonth()+1)).slice(-2)+"-"+("0"+n.getDate()).slice(-2)}
function reduced(){try{return !!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch(e){return false}}
function demo(){return !!window.ZOO_DEMO||/[?&]demo(=|&|$)/.test(location.search)}
function active(){return GLOBAL_ON||!!load().trial}
function prefs(email){var a=acc(load(),email);return {on:a.on!==false,sound:a.sound!==false,first:a.first||0,day:a.day||""}}
function setPrefs(email,p){var d=load(),a=acc(d,email);if("on" in p)a.on=!!p.on;if("sound" in p)a.sound=!!p.sound;store(d)}
function reset(email){var d=load(),a=acc(d,email);delete a.first;delete a.day;store(d)}
function setTrial(on){var d=load();if(on)d.trial=1;else delete d.trial;store(d)}
/* Quelle version pour cette connexion ? "long", "short" ou "" */
function decide(email){
 if(!idOf(email)||demo()||!active()||reduced())return "";
 var p=prefs(email);if(!p.on)return "";
 if(!p.first)return "long";
 if(p.day!==today())return "short";
 return "";
}
function mark(email){var d=load(),a=acc(d,email);if(!a.first)a.first=Date.now();a.day=today();store(d)}

/* ---------- lecteur ---------- */
var S=null;      /* lecture en cours : {box, video, kind, timers…} */
var armed=null;  /* connexion en cours : {email, kind, video} */
function css(){
 if(document.getElementById("zooIntroCss"))return;
 var s=document.createElement("style");s.id="zooIntroCss";
 s.textContent="#zooIntro{position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483000;background:#000;overflow:hidden;opacity:1;transition:opacity .7s ease}"+
 "#zooIntro.zi-out{opacity:0;pointer-events:none}"+
 "#zooIntro video,#zooIntro img{position:absolute;left:50%;top:50%;width:100vw;height:56.25vw;max-height:100vh;max-width:177.78vh;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);object-fit:contain;background:#000;border:0}"+
 "@media (orientation:portrait){#zooIntro video,#zooIntro img{width:140vw;height:78.75vw;max-width:none;max-height:none}}"+
 "#zooIntro img{opacity:0;transition:opacity .45s ease}#zooIntro img.zi-on{opacity:1;-webkit-animation:ziZoom 3s ease-out both;animation:ziZoom 3s ease-out both}"+
 "@-webkit-keyframes ziZoom{from{-webkit-transform:translate(-50%,-50%) scale(1)}to{-webkit-transform:translate(-50%,-50%) scale(1.05)}}"+
 "@keyframes ziZoom{from{transform:translate(-50%,-50%) scale(1)}to{transform:translate(-50%,-50%) scale(1.05)}}"+
 "#zooIntro .zi-skip{position:absolute;right:18px;bottom:18px;bottom:calc(18px + env(safe-area-inset-bottom));padding:9px 16px;border-radius:999px;border:1px solid rgba(214,178,94,.45);background:rgba(0,0,0,.35);color:#e9d39a;font:500 14px/1 Figtree,system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;opacity:0;transition:opacity .5s ease,background .2s}"+
 "#zooIntro .zi-skip.zi-on{opacity:.75}#zooIntro .zi-skip:hover,#zooIntro .zi-skip:focus{opacity:1;background:rgba(214,178,94,.18);outline:none}";
 document.head.appendChild(s);
}
function makeVideo(kind){
 var f=FILMS[kind],v=document.createElement("video");
 v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");v.playsInline=true;
 v.preload="auto";v.controls=false;v.disablePictureInPicture=true;v.setAttribute("aria-hidden","true");
 var a=document.createElement("source");a.src=DIR+f.mp4+"?v="+VERSION;a.type="video/mp4";
 v.appendChild(a);
 if(f.webm){var b=document.createElement("source");b.src=DIR+f.webm+"?v="+VERSION;b.type="video/webm";v.appendChild(b)}
 return v;
}
function overlay(){
 css();
 var box=document.getElementById("zooIntro");
 if(!box){box=document.createElement("div");box.id="zooIntro";box.setAttribute("role","presentation");document.body.appendChild(box)}
 box.className="";
 return box;
}
function clearTimers(){if(!S)return;for(var i=0;i<S.t.length;i++)clearTimeout(S.t[i]);S.t=[]}
function later(fn,ms){var id=setTimeout(fn,ms);if(S)S.t.push(id);return id}
/* Fin : fondu vers l’interface, puis tout est retiré */
function finish(fast){
 if(!S||S.ending)return;
 var s=S;s.ending=true;clearTimers();
 try{if(s.video){var v=s.video,vol=v.volume,n=0,id=setInterval(function(){n++;try{v.volume=Math.max(0,vol*(1-n/8))}catch(e){}if(n>=8){clearInterval(id);try{v.pause()}catch(e){}}},fast?30:70)}}catch(e){}
 s.box.className="zi-out";
 setTimeout(function(){try{if(s.video){s.video.pause();s.video.removeAttribute("src");while(s.video.firstChild)s.video.removeChild(s.video.firstChild);s.video.load()}}catch(e){}
  if(s.box.parentNode)s.box.parentNode.removeChild(s.box);if(S===s)S=null;if(s.done)try{s.done(s.result)}catch(e){}},fast?380:720);
}
/* Image de secours : affiche fixe, léger zoom, puis fondu. Si elle n’arrive pas non plus : on entre tout de suite. */
function fallback(){
 if(!S||S.ending||S.fb)return;
 var s=S;s.fb=true;s.result="affiche";
 try{if(s.video){s.video.pause();if(s.video.parentNode)s.video.parentNode.removeChild(s.video)}}catch(e){}
 var img=new Image(),shown=false;
 img.alt="Le Zoo des Savoirs";
 img.onload=function(){if(S!==s||s.ending)return;shown=true;s.box.insertBefore(img,s.box.firstChild);void img.offsetWidth;img.className="zi-on";later(function(){finish()},FILMS[s.kind].poster)};
 img.onerror=function(){if(S===s){s.result="rien";finish(true)}};
 img.src=POSTER;
 later(function(){if(!shown){s.result="rien";finish(true)}},1200);
}
function start(kind,o){
 o=o||{};
 if(S&&!S.cover)return;
 var box=overlay(),v=o.video||makeVideo(kind);
 S={box:box,video:v,kind:kind,t:[],done:o.done,result:"film",cover:false};
 var s=S;
 if(kind!=="short"){var sk=document.createElement("button");sk.type="button";sk.className="zi-skip";sk.textContent="Passer ›";sk.setAttribute("aria-label","Passer l’introduction");sk.onclick=function(){s.result="passe";finish(true)};box.appendChild(sk);later(function(){sk.className="zi-skip zi-on"},700)}
 box.onkeydown=null;
 if(o.fallback){s.video=null;fallback();return}
 if(!v.parentNode)box.insertBefore(v,box.firstChild);
 var started=false;
 v.onplaying=function(){started=true};
 v.onended=function(){finish()};
 v.onerror=function(){fallback()};
 var last=v.lastChild;if(last)last.onerror=function(){fallback()};
 v.ontimeupdate=function(){if(v.duration&&v.currentTime>=v.duration-0.12)finish()};
 try{v.currentTime=0}catch(e){}
 v.volume=VOLUME;v.muted=!o.sound;
 function tryPlay(muted){
  var p;try{v.muted=muted;p=v.play()}catch(e){fallback();return}
  if(p&&p.then)p.then(function(){s.sound=!muted},function(){if(S!==s||s.ending||s.fb)return;if(!muted)tryPlay(true);else fallback()});
 }
 tryPlay(!o.sound);
 later(function(){if(!started&&!(v.currentTime>0))fallback()},START_MS);
 later(function(){finish()},FILMS[kind].max);   /* garde-fou : jamais plus long que prévu */
}
/* Écoute Échap pour « Passer » */
document.addEventListener("keydown",function(e){if(S&&!S.cover&&S.kind!=="short"&&(e.key==="Escape"||e.keyCode===27)){S.result="passe";finish(true)}});

/* ---------- déroulé de la connexion ---------- */
/* Dans le geste de connexion (clic ou Entrée) : on choisit la version et on réveille la vidéo
   (lecture muette aussitôt mise en pause : Safari accepte ensuite de la relancer avec le son). */
function arm(email){
 cancel();
 var kind=decide(email);if(!kind)return;
 var v=makeVideo(kind);armed={email:idOf(email),kind:kind,video:v};
 try{v.muted=true;var p=v.play();if(p&&p.then)p.then(function(){if(armed&&armed.video===v&&!armed.go){v.pause();try{v.currentTime=0}catch(e){}}},function(){})}catch(e){}
}
/* Mot de passe accepté : voile noir (le film commence dans le noir) en attendant la confirmation du rôle */
function cover(){
 if(!armed||S)return;
 var box=overlay();S={box:box,t:[],cover:true,kind:armed.kind};
 later(function(){cancel()},COVER_MS);
}
/* Rôle enseignant confirmé : le film part, les données continuent de se charger dessous */
function go(email,role){
 var a=armed;armed=null;
 if(!a||a.email!==idOf(email)||(role!=="teacher"&&role!=="admin")){cancel();return}
 if(S&&S.cover){clearTimers();S.cover=false;var b=S.box;S=null;b.className=""}
 a.go=true;mark(email);
 start(a.kind,{sound:prefs(email).sound,video:a.video});
}
function cancel(){
 if(armed){try{armed.video.pause();armed.video.removeAttribute("src");while(armed.video.firstChild)armed.video.removeChild(armed.video.firstChild);armed.video.load()}catch(e){}armed=null}
 if(S){var s=S;clearTimers();try{if(s.video)s.video.pause()}catch(e){}if(s.box&&s.box.parentNode)s.box.parentNode.removeChild(s.box);S=null}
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
 function show(kind,o){o=o||{};say("");play(kind,{sound:o.sound,fallback:o.fallback,done:function(r){say(r==="film"?"":r==="affiche"?"Le film n’a pas démarré : c’est l’image de secours qui a été montrée.":r==="rien"?"Ni le film ni l’image n’ont pu être chargés : l’espace s’ouvre directement.":"")}})}
 box.appendChild(check("Activer l’introduction",p.on,function(v){setPrefs(email,{on:v})}));
 box.appendChild(check("Activer le son",p.sound,function(v){setPrefs(email,{sound:v})}));
 var row=el("div","actions");row.appendChild(btn("🎬 Revoir l’introduction",function(){show("long",{sound:prefs(email).sound})},""));box.appendChild(row);
 box.appendChild(el("p","muted",reduced()?"Votre appareil demande de réduire les animations : l’introduction ne se lance pas toute seule à la connexion.":"Version longue à votre toute première connexion, version courte à la première connexion de chaque jour, puis plus rien de la journée."));
 if(admin){
  var a=el("div","zi-admin");a.style.cssText="margin-top:18px;padding-top:14px;border-top:1px dashed var(--line,#ccc)";
  a.appendChild(el("h3",null,"Essais de l’administrateur"));
  var snd=true;
  a.appendChild(check("Essayer avec le son",true,function(v){snd=v}));
  var r2=el("div","actions");r2.style.cssText="display:flex;flex-wrap:wrap;gap:8px";
  r2.appendChild(btn("▶ Version longue",function(){show("long",{sound:snd})}));
  r2.appendChild(btn("▶ Version courte",function(){show("short",{sound:snd})}));
  r2.appendChild(btn("▶ V2 à l’essai",function(){show("v2",{sound:snd})}));
  r2.appendChild(btn("🖼️ Image de secours",function(){show("long",{fallback:true})}));
  r2.appendChild(btn("↺ Remettre à zéro mon historique",function(){reset(email);say("Historique effacé : votre prochaine connexion sur cet appareil sera une « première connexion ».")}));
  a.appendChild(r2);
  a.appendChild(check("Essai : jouer l’introduction à mes connexions sur cet appareil",!!load().trial,function(v){setTrial(v);say(v?"Essai activé sur cet appareil. Déconnectez-vous puis reconnectez-vous pour le voir.":"Essai arrêté.")}));
  a.appendChild(el("p","muted",GLOBAL_ON?"Pour tous les enseignants : activée.":"Pour tous les enseignants : pas encore activée (elle attend votre validation). Les autres enseignants ne voient ni l’introduction ni cette rubrique."));
  box.appendChild(a);
 }
 box.appendChild(msg);
 return true;
}
/* Lecture à la demande (réglages, essais) : ne touche pas à l’historique */
function play(kind,o){if(S)return;start(FILMS[kind]?kind:"long",o||{})}

window.ZooIntro={arm:arm,cover:cover,go:go,cancel:cancel,play:play,decide:decide,prefs:prefs,setPrefs:setPrefs,reset:reset,setTrial:setTrial,mount:mount,active:active,playing:function(){return !!S},GLOBAL_ON:GLOBAL_ON};
})();
