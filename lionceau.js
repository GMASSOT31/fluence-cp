/* « Le petit rugissement raté » : lionceau de l’accueil élève (zoo-connecte.html, carte « Bonjour »).
   - Petit dessin SVG articulé (oreilles, sourcils, yeux, bouche, poitrine, pattes), animé en CSS, 3 s au plus.
     Il sort de derrière le bord du bouton 🔊 de l’action principale, rate son rugissement, fait un clin d’œil,
     montre le gros bouton de la patte, puis reste en petite vignette. Aucun son, aucun texte.
   - Décoratif : ne reçoit aucun clic, n’est pas annoncé (aria-hidden), ne déplace rien (place réservée dès le dessin).
   - Animation jouée une seule fois par élève sur ce navigateur (localStorage « zoo_lionceau » : empreintes de
     l’identifiant interne, jamais de prénom ni de code). Mémoire impossible, animations réduites ou déjà vu :
     vignette immobile. Un toucher sur l’accueil ou un changement d’écran arrête l’animation.
   - Elle attend que le lionceau soit visible (pas sous un message ou la visite guidée de la démo).
   - Essai : ajouter ?lionceau=1 à l’adresse (rejoue sans toucher à la mémoire) ou ZooCub.replay().
   Syntaxe ES5. */
(function(){
"use strict";
var VERSION="2",KEY="zoo_lionceau",DUR=3000,MAX=60;
var forced=/[?&]lionceau=1(&|$)/.test(location.search),forcedDone=false;
var mem={};          /* élèves déjà vus depuis l’ouverture de la page */
var cur=null;        /* animation en cours : {root, card, t, iv} */
function hash(t){var a=2166136261,b=5381,i,c;for(i=0;i<t.length;i++){c=t.charCodeAt(i);a=((a^c)*16777619)>>>0;b=((b*33)^c)>>>0}return "e"+a.toString(36)+b.toString(36)}
function load(){var d;try{d=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){d=null}if(!d||typeof d!=="object"||d.v!==VERSION||!(d.ids instanceof Array))d={v:VERSION,ids:[]};return d}
function seen(id){return !!mem[id]||load().ids.indexOf(id)>=0}
/* Note « vu ». Renvoie false si l’appareil ne garde rien : dans ce cas on n’anime pas. */
function mark(id){
 mem[id]=1;
 try{var d=load();if(d.ids.indexOf(id)<0)d.ids.unshift(id);if(d.ids.length>MAX)d.ids.length=MAX;localStorage.setItem(KEY,JSON.stringify(d));return load().ids.indexOf(id)>=0}catch(e){return false}
}
function reduced(){try{return !!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)}catch(e){return false}}

var SVG='<svg viewBox="0 0 100 90" width="100%" height="100%" focusable="false" aria-hidden="true">'+
 '<defs><clipPath id="cubClip"><rect x="-10" y="-30" width="120" height="110"/></clipPath></defs>'+
 '<g clip-path="url(#cubClip)"><g class="c-rise">'+
  '<g transform="translate(50 80)"><g class="c-chest"><ellipse cx="0" cy="8" rx="25" ry="17" fill="#E2A93F"/><ellipse cx="0" cy="10" rx="13" ry="12" fill="#FFF1D0"/></g></g>'+
  '<circle cx="28" cy="29" r="10.5" fill="#E2A93F"/><circle cx="28" cy="30" r="5.5" fill="#F6C9A0"/>'+
  '<g transform="translate(69 36)"><g class="c-ear"><circle cx="3" cy="-7" r="10.5" fill="#E2A93F"/><circle cx="3" cy="-6" r="5.5" fill="#F6C9A0"/></g></g>'+
  '<circle cx="50" cy="50" r="26" fill="#EDB84F"/>'+
  '<circle cx="43.5" cy="26" r="5" fill="#C98A2B"/><circle cx="56.5" cy="26" r="5" fill="#C98A2B"/><circle cx="50" cy="22.5" r="5.6" fill="#C98A2B"/>'+
  '<circle cx="31" cy="58" r="4.2" fill="#F4A27A" opacity=".55"/><circle cx="69" cy="58" r="4.2" fill="#F4A27A" opacity=".55"/>'+
  '<ellipse cx="50" cy="60" rx="15" ry="11" fill="#FFF1D0"/>'+
  '<g class="c-brows" fill="none" stroke="#8A5A1F" stroke-width="2.6" stroke-linecap="round"><path d="M33 39.5 L43 37.5"/><path d="M57 37.5 L67 39.5"/></g>'+
  '<g transform="translate(39 46.5)"><g class="c-eye"><ellipse cx="0" cy="0" rx="3.7" ry="4.5" fill="#3A2A1A"/><circle cx="1.2" cy="-1.5" r="1.2" fill="#fff"/></g></g>'+
  '<g transform="translate(61 46.5)"><g class="c-eye c-wink"><ellipse cx="0" cy="0" rx="3.7" ry="4.5" fill="#3A2A1A"/><circle cx="1.2" cy="-1.5" r="1.2" fill="#fff"/></g></g>'+
  '<path d="M46.2 53.5 Q50 51.8 53.8 53.5 Q52.5 57.6 50 57.8 Q47.5 57.6 46.2 53.5Z" fill="#7A4A21"/>'+
  '<path class="c-smile" d="M43 62 Q50 69.5 57 62" fill="none" stroke="#7A4A21" stroke-width="2.2" stroke-linecap="round"/>'+
  '<g transform="translate(50 60.5)"><g class="c-mouth"><ellipse cx="0" cy="4.5" rx="4.6" ry="5" fill="#7A3B2E"/><ellipse cx="0" cy="7" rx="2.8" ry="2.2" fill="#F08A8A"/></g></g>'+
  '<g class="c-mip" fill="none" stroke="#C98A2B" stroke-width="2" stroke-linecap="round"><path d="M80 52 L86 49"/><path d="M81 59 L88 59"/><path d="M80 66 L86 69"/></g>'+
 '</g></g>'+
 '<g class="c-paws">'+
  '<g transform="translate(30 80)"><g class="c-point"><ellipse cx="0" cy="0" rx="10.5" ry="6.8" fill="#F3C465"/><path d="M-4 -1 V4 M0 -1.5 V4.5 M4 -1 V4" stroke="#C98A2B" stroke-width="1.6" stroke-linecap="round"/></g></g>'+
  '<g transform="translate(70 80)"><ellipse cx="0" cy="0" rx="10.5" ry="6.8" fill="#F3C465"/><path d="M-4 -1 V4 M0 -1.5 V4.5 M4 -1 V4" stroke="#C98A2B" stroke-width="1.6" stroke-linecap="round"/></g>'+
 '</g></svg>';
var STAR='<svg viewBox="0 0 20 20" width="100%" height="100%" aria-hidden="true" focusable="false"><path d="M10 1 L12.2 7.8 L19 10 L12.2 12.2 L10 19 L7.8 12.2 L1 10 L7.8 7.8Z" fill="#FFD54A" stroke="#E0A500" stroke-width="1"/></svg>';

function css(){
 if(document.getElementById("zooCubCss"))return;
 var D=(DUR/1000)+"s",s=document.createElement("style");s.id="zooCubCss";
 function A(sel,name){return ".cub-play "+sel+"{-webkit-animation:"+name+" "+D+" ease-out both;animation:"+name+" "+D+" ease-out both}"}
 function K(name,body){return "@-webkit-keyframes "+name+"{"+body+"}@keyframes "+name+"{"+body+"}"}
 function T(v){return "-webkit-transform:"+v+";transform:"+v}
 s.textContent=
 ".cub-host{position:relative}"+
 ".home-hero.has-cub .ms-title{padding-right:84px}"+
 ".cub{position:absolute;right:1px;bottom:calc(100% - 8px);width:76px;height:68px;pointer-events:none;z-index:2;-webkit-user-select:none;user-select:none}"+
 ".cub svg{display:block;overflow:visible}"+
 ".cub-stars{position:absolute;right:88px;bottom:calc(100% - 9px);width:54px;height:22px;pointer-events:none;z-index:2;opacity:0}"+
 ".cub-stars i{position:absolute;width:13px;height:13px}.cub-stars i:nth-child(1){left:0;top:8px}.cub-stars i:nth-child(2){left:20px;top:0;width:17px;height:17px}.cub-stars i:nth-child(3){left:41px;top:9px}"+
 "@media(max-width:600px){.cub{width:64px;height:58px;bottom:calc(100% - 7px)}.home-hero.has-cub .ms-title{padding-right:70px}.cub-stars{right:76px}}"+
 ".cub g{-webkit-transform-origin:0 0;transform-origin:0 0}"+
 /* pose de repos = vignette (fin de l’animation, ou tout de suite si elle n’est pas jouée) */
 ".cub .c-rise{"+T("translateY(12px)")+"}.cub .c-mouth{"+T("scaleY(0)")+"}.cub .c-mip{opacity:0}"+
 A(".c-rise","cubRise")+A(".c-paws","cubPaws")+A(".c-chest","cubChest")+A(".c-brows","cubBrows")+A(".c-eye","cubEye")+A(".c-eye.c-wink","cubWink")+
 A(".c-mouth","cubMouth")+A(".c-smile","cubSmile")+A(".c-ear","cubEar")+A(".c-mip","cubMip")+A(".c-point","cubPoint")+
 ".cub-play+.cub-stars,.cub-stars.cub-play{-webkit-animation:cubStars "+D+" linear both;animation:cubStars "+D+" linear both}"+
 K("cubRise","0%{"+T("translateY(64px)")+"}7%{"+T("translateY(45px)")+"}11%{"+T("translateY(45px)")+"}18%{"+T("translateY(5px)")+"}30%{"+T("translateY(2px)")+"}41%{"+T("translateY(0)")+"}44%{"+T("translateY(0)")+"}47%{"+T("translateY(3px)")+"}53%{"+T("translateY(0)")+"}85%{"+T("translateY(0)")+"}100%{"+T("translateY(12px)")+"}")+
 K("cubPaws","0%{opacity:0;"+T("translateY(-7px)")+"}8%{opacity:0;"+T("translateY(-7px)")+"}13%{opacity:1;"+T("translateY(1px)")+"}16%{opacity:1;"+T("translateY(0)")+"}100%{opacity:1;"+T("translateY(0)")+"}")+
 K("cubChest","0%,20%{"+T("scale(1)")+"}40%{"+T("scale(1.13)")+"}43%{"+T("scale(1.13)")+"}47%{"+T("scale(.95)")+"}55%,100%{"+T("scale(1)")+"}")+
 K("cubBrows","0%,20%{"+T("translateY(0)")+"}40%{"+T("translateY(-3px)")+"}43%{"+T("translateY(-3px)")+"}46%{"+T("translateY(-5.5px)")+"}55%{"+T("translateY(-5.5px)")+"}62%,100%{"+T("translateY(0)")+"}")+
 K("cubEye","0%,43%{"+T("scale(1)")+"}46%{"+T("scale(1.32)")+"}55%{"+T("scale(1.32)")+"}60%,100%{"+T("scale(1)")+"}")+
 K("cubWink","0%,43%{"+T("scale(1)")+"}46%{"+T("scale(1.32)")+"}55%{"+T("scale(1.32)")+"}60%{"+T("scale(1)")+"}63%{"+T("scale(1)")+"}66%{"+T("scale(1.15,.12)")+"}73%{"+T("scale(1.15,.12)")+"}77%,100%{"+T("scale(1)")+"}")+
 K("cubMouth","0%,43%{"+T("scaleY(0)")+"}46%{"+T("scaleY(1)")+"}54%{"+T("scaleY(1)")+"}58%,100%{"+T("scaleY(0)")+"}")+
 K("cubSmile","0%,43%{opacity:1}44.5%{opacity:0}56%{opacity:0}59%,100%{opacity:1}")+
 K("cubEar","0%,45%{"+T("rotate(0deg)")+"}50%{"+T("rotate(62deg)")+"}53%{"+T("rotate(52deg)")+"}82%{"+T("rotate(52deg)")+"}90%,100%{"+T("rotate(0deg)")+"}")+
 K("cubMip","0%,44%{opacity:0}47%{opacity:1}54%{opacity:1}60%,100%{opacity:0}")+
 K("cubPoint","0%,65%{"+T("translate(0,0) rotate(0deg)")+"}71%{"+T("translate(-9px,-7px) rotate(-38deg)")+"}75%{"+T("translate(-6px,-5px) rotate(-28deg)")+"}79%{"+T("translate(-10px,-7px) rotate(-40deg)")+"}84%{"+T("translate(-9px,-7px) rotate(-38deg)")+"}90%,100%{"+T("translate(0,0) rotate(0deg)")+"}")+
 K("cubStars","0%,66%{opacity:0}72%{opacity:1}85%{opacity:1}95%,100%{opacity:0}");
 document.head.appendChild(s);
}
var run=null;        /* animation commencée : {id, t0}, pour la reprendre si l’accueil est redessiné */
function halt(){run=null;stop()}   /* arrêt voulu (toucher, écran quitté) : pas de reprise */
function stop(){
 if(!cur)return;
 var c=cur;cur=null;clearTimeout(c.t);clearInterval(c.iv);
 c.root.className="cub";if(c.stars)c.stars.className="cub-stars";
 try{c.card.removeEventListener("click",halt,true)}catch(e){}
}
/* from : ms déjà jouées (l’accueil a été redessiné pendant l’animation : elle reprend au même instant) */
function animate(root,stars,card,id,from){
 stop();
 from=from||0;
 cur={root:root,stars:stars,card:card};
 run={id:id||"",t0:Date.now()-from};
 if(from){var d="-"+from+"ms",all=root.querySelectorAll("g,path"),i;for(i=0;i<all.length;i++){all[i].style.webkitAnimationDelay=d;all[i].style.animationDelay=d}stars.style.webkitAnimationDelay=d;stars.style.animationDelay=d}
 root.className="cub cub-play";stars.className="cub-stars cub-play";
 card.addEventListener("click",halt,true);            /* un toucher sur l’accueil : la mascotte se range tout de suite */
 cur.t=setTimeout(function(){run=null;stop()},DUR+60-from);
 cur.iv=setInterval(function(){var c=cur;if(!c)return;if(!document.body.contains(c.root)){stop();return}if(document.hidden||c.root.offsetParent===null)halt()},200);
}
/* card : la carte « Bonjour » ; o : {sid, wait} (wait = une autre scène passe d’abord). Renvoie "anime", "vignette" ou "". */
function mount(card,o){
 o=o||{};
 if(!card||!card.querySelector)return "";
 var go=card.querySelector(".home-act-row .home-next"),gs=!go;if(gs)go=card.querySelector(".row > .go-next");if(!go)return "";   /* accueil CP, sinon accueil GS */
 var row=go.parentNode;
 css();
 card.className+=" has-cub";row.className+=" cub-host";
 var root=document.createElement("div");root.className="cub";root.setAttribute("aria-hidden","true");root.innerHTML=SVG;
 var stars=document.createElement("div");stars.className="cub-stars";stars.setAttribute("aria-hidden","true");stars.innerHTML="<i>"+STAR+"</i><i>"+STAR+"</i><i>"+STAR+"</i>";
 row.appendChild(root);row.appendChild(stars);
 /* Accueil GS : le gros bouton ne va pas jusqu’au bord de la ligne, le lionceau se cale sur son bord droit */
 function place(){try{var off=row.clientWidth-(go.offsetLeft+go.offsetWidth);root.style.right=stars.style.right="";if(gs&&off>4&&go.offsetParent===row){var sr=parseFloat(getComputedStyle(stars).right)||0;root.style.right=(off+1)+"px";stars.style.right=(off+sr)+"px";
   /* un texte qui irait sous le lionceau passe à la ligne avant lui (place gardée dès l’affichage) */
   var cl=root.getBoundingClientRect(),ks=card.children,k,t,rg,tr;
   for(k=0;k<ks.length;k++){t=ks[k];if(t===row||!/^(H2|P)$/.test(t.tagName))continue;t.style.paddingRight="";
    rg=document.createRange();rg.selectNodeContents(t);tr=rg.getBoundingClientRect();
    if(tr.bottom>cl.top+4&&tr.right>cl.left-6)t.style.paddingRight=Math.ceil(t.getBoundingClientRect().right-cl.left+8)+"px"}
  }}catch(e){}}
 place();
 if(lastPlace)window.removeEventListener("resize",lastPlace);lastPlace=place;window.addEventListener("resize",place);
 last={root:root,stars:stars,card:card};
 if(reduced()||o.wait)return "vignette";
 var id=o.sid==null?"":hash("zoo|"+o.sid),force=forced&&!forcedDone;
 if(run&&run.id===(id||"force")&&Date.now()-run.t0<DUR-150){animate(root,stars,card,run.id,Date.now()-run.t0);return "anime"}
 if(!force&&(!id||seen(id)))return "vignette";
 /* On attend que le lionceau soit visible (pas sous un message, une scène ou la visite guidée de la démo) */
 function begin(){
  if(force){forcedDone=true;animate(root,stars,card,id||"force");return true}
  if(seen(id))return true;
  if(!mark(id))return true;           /* rien n’a pu être gardé : pas d’animation, elle reviendrait à chaque fois */
  animate(root,stars,card,id);return true;
 }
 var demo=!!window.ZOO_DEMO;                 /* démo : la visite guidée s’ouvre un instant après l’accueil */
 if(!demo&&clear(root,card)){begin();return cur?"anime":"vignette"}
 clearInterval(waitIv);var n=0;
 waitIv=setInterval(function(){n++;if(n>400||!document.body.contains(root)){clearInterval(waitIv);return}if(demo&&n<5)return;if(clear(root,card)){clearInterval(waitIv);begin()}},300);
 return "attente";
}
var waitIv=0,lastPlace=null;
/* Le lionceau est-il à l’écran, sans rien par-dessus ? */
function clear(root,card){
 try{
  if(document.hidden)return false;
  if(document.getElementById("tour-dim")||document.getElementById("tour-bubble"))return false;   /* visite guidée de la démo */
  var r=root.getBoundingClientRect();if(!r.width)return false;
  var e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  return !!e&&card.contains(e);
 }catch(e){return true}
}
var last=null;
function replay(){if(!last||!document.body.contains(last.root))return false;animate(last.root,last.stars,last.card,"rejoue");return true}
document.addEventListener("visibilitychange",function(){if(document.hidden)halt()});
window.ZooCub={mount:mount,replay:replay,stop:halt,playing:function(){return !!cur},DUR:DUR};
})();
