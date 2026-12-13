/* « Le petit rugissement raté » : lionceau de l’accueil élève (zoo-connecte.html, carte « Bonjour »).
   - Petit dessin SVG articulé (oreilles, sourcils, yeux, bouche, poitrine, pattes), animé en CSS, 3 s au plus.
     Il sort de derrière le bord du bouton 🔊 de l’action principale, rate son rugissement, fait un clin d’œil,
     montre le gros bouton de la patte, puis reste en petite vignette. Aucun son, aucun texte.
   - Décoratif : ne reçoit aucun clic, n’est pas annoncé (aria-hidden), ne déplace rien (place réservée dès le dessin).
   - Animation jouée une seule fois par élève sur ce navigateur (localStorage « zoo_lionceau » : empreintes de
     l’identifiant interne, jamais de prénom ni de code). Mémoire impossible, animations réduites ou déjà vu :
     vignette immobile. Un toucher sur l’accueil ou un changement d’écran arrête l’animation.
   - Elle attend que le lionceau soit visible (pas sous un message ou la visite guidée de la démo).
   - Réactions (v4) : joie après un exercice réussi, encouragement après un exercice raté (ZooCub.react(ok), posé
     sur le gros bouton de l’écran de fin), coucou à l’accueil si l’élève revient après 3 jours ou plus. Moins de
     2 s, sans son, sans rien déplacer ni bloquer ; rien si « réduire les animations ».
   - Essai : ajouter ?lionceau=1 à l’adresse (rejoue sans toucher à la mémoire) ou ZooCub.replay().
   Syntaxe ES5. */
(function(){
"use strict";
var VERSION="2",KEY="zoo_lionceau",DUR=3000,MAX=60,AWAY=3;
var KINDS={play:DUR,joy:1800,cheer:2000,hello:1800};   /* classe CSS → durée (ms) */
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
/* Jours depuis la dernière venue de cet élève sur ce navigateur (0 si inconnue) ; note aujourd’hui. */
function away(id){
 try{var d=load(),t=Math.floor(Date.now()/864e5),l=d.last&&typeof d.last==="object"?d.last:{},o={},i,k,was=l[id]||0;
  if(d.ids.indexOf(id)<0)return 0;
  l[id]=t;for(i=0;i<d.ids.length;i++){k=d.ids[i];if(l[k])o[k]=l[k]}d.last=o;localStorage.setItem(KEY,JSON.stringify(d));
  return was?t-was:0}catch(e){return 0}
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
 '<g class="c-outfit"></g></g></g>'+
 '<g class="c-paws">'+
  '<g transform="translate(30 80)"><g class="c-point"><ellipse cx="0" cy="0" rx="10.5" ry="6.8" fill="#F3C465"/><path d="M-4 -1 V4 M0 -1.5 V4.5 M4 -1 V4" stroke="#C98A2B" stroke-width="1.6" stroke-linecap="round"/></g></g>'+
  '<g transform="translate(70 80)"><ellipse cx="0" cy="0" rx="10.5" ry="6.8" fill="#F3C465"/><path d="M-4 -1 V4 M0 -1.5 V4.5 M4 -1 V4" stroke="#C98A2B" stroke-width="1.6" stroke-linecap="round"/></g>'+
 '</g></svg>';
var STAR='<svg viewBox="0 0 20 20" width="100%" height="100%" aria-hidden="true" focusable="false"><path d="M10 1 L12.2 7.8 L19 10 L12.2 12.2 L10 19 L7.8 12.2 L1 10 L7.8 7.8Z" fill="#FFD54A" stroke="#E0A500" stroke-width="1"/></svg>';

/* Décors SVG fixes, à la taille du vrai lionceau, hors des yeux et du bouton. */
var OUTFITS=[
 ["auto","Automatique (calendrier du Zoo)"],["none","Sans accessoire"],
 ["noel","Noël · bonnet rouge"],["hiver","Hiver · écharpe bleue"],
 ["carnaval","Carnaval · chapeau à confettis"],["printemps","Printemps · couronne de fleurs"],
 ["ete","Fin d’année et été · chapeau de paille"],["rentree","Rentrée · casquette d’écolier"],
 ["halloween","Halloween · costume de fantôme"]
];
var COSTUMES={
 noel:'<path d="M31 25 Q32 8 50 6 Q67 4 75 13 L80 23 L71 24 Q67 15 61 19 L66 24Z" fill="#CB3948" stroke="#94293D" stroke-width="1.5"/><path d="M32 23 Q49 18 67 22 Q71 24 68 29 Q49 25 32 30 Q27 28 32 23Z" fill="#FFF6E9" stroke="#E7CCAF" stroke-width="1.2"/><circle cx="79" cy="23" r="6" fill="#FFF6E9" stroke="#E7CCAF" stroke-width="1.2"/>',
 hiver:'<path d="M54 72 Q64 70 71 69 Q73 76 77 80 L72 82 Q69 80 66 76 L65 82 L59 82 L60 75Z" fill="#326EAC"/><path d="M30 71 Q49 77 70 69 L71 75 Q50 83 32 77Z" fill="#60A3DC" stroke="#326EAC" stroke-width="1.1"/><path d="M40 77 L39 75 M49 78 L48 76 M58 77 L57 75" stroke="#C1E5F8" fill="none" stroke-width="1.4"/>',
 carnaval:'<path d="M37 24 L46 5 Q48 2 50 5 L65 22 Q51 30 37 24Z" fill="#8A5ECA" stroke="#604681" stroke-width="1.3"/><path d="M41 16 L57 13 L61 17 L39 21Z" fill="#F7AF52"/><circle cx="48" cy="5" r="4" fill="#F6C049"/><circle cx="55" cy="22" r="2" fill="#FCE4F3"/><circle cx="47" cy="22" r="2" fill="#93E0C1"/>',
 printemps:'<path d="M30 26 Q50 13 70 26 Q50 20 30 29Z" fill="#408C57"/><path d="M36 23 Q30 17 26 19 Q29 24 36 25 M63 23 Q69 17 74 19 Q71 24 63 25" fill="#6BA95B"/><path d="M35 21 Q31 17 35 15 Q39 14 40 18 Q43 17 44 21 Q44 24 40 24 Q39 28 36 25Z M59 21 Q56 18 59 16 Q63 14 65 18 Q69 17 69 21 Q69 24 65 24 Q64 27 61 26Z" fill="#FA8DA9"/><circle cx="39" cy="21" r="2.1" fill="#FFF2AB"/><circle cx="64" cy="21" r="2.1" fill="#FFF2AB"/><circle cx="51" cy="18" r="5" fill="#FFF6E9"/><circle cx="51" cy="18" r="2" fill="#EDAE47"/>',
 ete:'<path d="M37 24 Q39 8 50 8 Q63 8 66 24Z" fill="#F0CA76" stroke="#B48A43" stroke-width="1.2"/><path d="M37 20 Q51 24 65 20 L66 24 Q51 29 36 24Z" fill="#36957C"/><path d="M24 24 Q48 29 72 22 Q79 22 78 26 Q62 34 29 29 Q24 28 24 24Z" fill="#F3D28B" stroke="#B48A43" stroke-width="1.2"/>',
 rentree:'<path d="M31 25 Q38 10 54 12 Q64 13 68 23 Q51 27 31 25Z" fill="#589991" stroke="#356B67" stroke-width="1.4"/><path d="M58 23 Q73 20 76 25 Q70 31 50 29 L43 26Z" fill="#356B67"/><path d="M50 14 Q46 16 45 21" fill="none" stroke="#A8D4C1" stroke-width="1.2"/><circle cx="55" cy="20" r="2.4" fill="#FFDA76"/>',
 halloween:'<path d="M23 45 Q24 16 50 12 Q76 15 77 45 L83 78 Q76 82 71 76 Q64 85 58 79 Q49 86 43 79 Q34 82 29 76 Q22 82 18 76Z M31 50 Q32 31 50 31 Q68 31 70 50 Q70 71 50 73 Q30 71 31 50Z" fill="#FAF5FF" stroke="#BBABDA" stroke-width="1.6" fill-rule="evenodd"/><path d="M26 52 L23 70 M75 51 L78 70" fill="none" stroke="#D8CEEB" stroke-width="2" stroke-linecap="round"/>'
};
var outfit="auto";
function cleanOutfit(v){return typeof v==="string"&&(v==="auto"||v==="none"||Object.prototype.hasOwnProperty.call(COSTUMES,v))?v:"auto"}
function season(d){
 var m=d.getMonth()+1, day=d.getDate();
 if(m===12)return "noel";
 if(m===1)return "hiver";
 if(m===2||(m===3&&day<=10))return "carnaval";
 if(m===3||m===4||m===5)return "printemps";
 if(m>=6&&m<=8)return "ete";
 if(m===9)return "rentree";
 if((m===10&&day>=20)||(m===11&&day<=3))return "halloween";
 return "none";
}
function paintOutfit(node,value){
 if(!node)return;
 var style=cleanOutfit(value);if(style==="auto")style=season(new Date());
 node.setAttribute("data-cub-outfit",style);
 node.innerHTML=COSTUMES[style]||"";
}
function setOutfit(v){
 outfit=cleanOutfit(v);
 var nodes=document.querySelectorAll(".cub .c-outfit"),i;
 for(i=0;i<nodes.length;i++)paintOutfit(nodes[i],outfit);
}
function loadOutfit(client,token){
 if(!client||!token)return;
 try{Promise.resolve(client.rpc("student_get_cub_outfit",{p_token:token})).then(function(r){if(r&&!r.error)setOutfit(r.data)},function(){})}catch(e){}
}
function previewOutfit(box,value){
 box.innerHTML=SVG.replace(/<defs>[\s\S]*?<\/defs>/,"").replace('clip-path="url(#cubClip)"',"");
 paintOutfit(box.querySelector(".c-outfit"),value);
}

function css(){
 if(document.getElementById("zooCubCss"))return;
 var D=(DUR/1000)+"s",s=document.createElement("style");s.id="zooCubCss";
 function A(sel,name){return ".cub-play "+sel+"{-webkit-animation:"+name+" "+D+" ease-out both;animation:"+name+" "+D+" ease-out both}"}
 function B(cls,sel,name){var d=(KINDS[cls]/1000)+"s";return ".cub-"+cls+" "+sel+"{-webkit-animation:"+name+" "+d+" ease-in-out both;animation:"+name+" "+d+" ease-in-out both}"}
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
 /* réactions : joie (il réussit son rugissement et saute), encouragement (il hoche la tête et montre le bouton), coucou (il fait signe) */
 B("joy",".c-rise","cubJRise")+B("joy",".c-mouth","cubJMouth")+B("joy",".c-smile","cubJSmile")+B("joy",".c-mip","cubJMip")+B("joy",".c-brows","cubJBrows")+B("joy",".c-chest","cubJChest")+
 ".cub-stars.cub-joy{-webkit-animation:cubJStars "+(KINDS.joy/1000)+"s linear both;animation:cubJStars "+(KINDS.joy/1000)+"s linear both}"+
 B("cheer",".c-rise","cubCRise")+B("cheer",".c-eye.c-wink","cubCWink")+B("cheer",".c-point","cubCPoint")+B("cheer",".c-brows","cubCBrows")+
 B("hello",".c-rise","cubHRise")+B("hello",".c-point","cubHWave")+B("hello",".c-eye","cubHBlink")+
 K("cubJRise","0%{"+T("translateY(12px)")+"}12%{"+T("translateY(0)")+"}24%{"+T("translateY(-9px)")+"}36%{"+T("translateY(0)")+"}48%{"+T("translateY(-9px)")+"}60%{"+T("translateY(0)")+"}84%{"+T("translateY(0)")+"}100%{"+T("translateY(12px)")+"}")+
 K("cubJMouth","0%,10%{"+T("scaleY(0)")+"}16%{"+T("scaleY(1)")+"}38%{"+T("scaleY(1)")+"}44%,100%{"+T("scaleY(0)")+"}")+
 K("cubJSmile","0%,10%{opacity:1}14%{opacity:0}40%{opacity:0}45%,100%{opacity:1}")+
 K("cubJMip","0%,12%{opacity:0}18%{opacity:1}38%{opacity:1}46%,100%{opacity:0}")+
 K("cubJBrows","0%,8%{opacity:1}14%{opacity:0}80%{opacity:0}90%,100%{opacity:1}")+
 K("cubJChest","0%,8%{"+T("scale(1)")+"}16%{"+T("scale(1.12)")+"}60%{"+T("scale(1.12)")+"}72%,100%{"+T("scale(1)")+"}")+
 K("cubJStars","0%,14%{opacity:0}22%{opacity:1}74%{opacity:1}90%,100%{opacity:0}")+
 K("cubCRise","0%{"+T("translateY(12px)")+"}12%{"+T("translateY(0)")+"}22%{"+T("translateY(5px)")+"}32%{"+T("translateY(0)")+"}42%{"+T("translateY(5px)")+"}52%{"+T("translateY(0)")+"}86%{"+T("translateY(0)")+"}100%{"+T("translateY(12px)")+"}")+
 K("cubCBrows","0%,10%{"+T("translateY(0)")+"}18%{"+T("translateY(-3px)")+"}80%{"+T("translateY(-3px)")+"}90%,100%{"+T("translateY(0)")+"}")+
 K("cubCWink","0%,54%{"+T("scale(1)")+"}58%{"+T("scale(1.15,.12)")+"}68%{"+T("scale(1.15,.12)")+"}73%,100%{"+T("scale(1)")+"}")+
 K("cubCPoint","0%,54%{"+T("translate(0,0) rotate(0deg)")+"}62%{"+T("translate(-9px,-7px) rotate(-38deg)")+"}68%{"+T("translate(-6px,-5px) rotate(-28deg)")+"}74%{"+T("translate(-10px,-7px) rotate(-40deg)")+"}82%{"+T("translate(-9px,-7px) rotate(-38deg)")+"}92%,100%{"+T("translate(0,0) rotate(0deg)")+"}")+
 K("cubHRise","0%{"+T("translateY(12px)")+"}14%{"+T("translateY(0)")+"}84%{"+T("translateY(0)")+"}100%{"+T("translateY(12px)")+"}")+
 K("cubHWave","0%,12%{"+T("translate(0,0) rotate(0deg)")+"}22%{"+T("translate(-6px,-17px) rotate(-28deg)")+"}32%{"+T("translate(-6px,-17px) rotate(18deg)")+"}42%{"+T("translate(-6px,-17px) rotate(-28deg)")+"}52%{"+T("translate(-6px,-17px) rotate(18deg)")+"}62%{"+T("translate(-6px,-17px) rotate(-28deg)")+"}72%{"+T("translate(-6px,-17px) rotate(0deg)")+"}84%,100%{"+T("translate(0,0) rotate(0deg)")+"}")+
 K("cubHBlink","0%,36%{"+T("scale(1)")+"}40%{"+T("scale(1.1,.12)")+"}44%,100%{"+T("scale(1)")+"}")+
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
function animate(root,stars,card,id,from,kind){
 stop();
 from=from||0;kind=KINDS[kind]?kind:"play";var dur=KINDS[kind];
 cur={root:root,stars:stars,card:card};
 run=kind==="play"?{id:id||"",t0:Date.now()-from}:null;
 if(from){var d="-"+from+"ms",all=root.querySelectorAll("g,path"),i;for(i=0;i<all.length;i++){all[i].style.webkitAnimationDelay=d;all[i].style.animationDelay=d}stars.style.webkitAnimationDelay=d;stars.style.animationDelay=d}
 root.className="cub cub-"+kind;stars.className="cub-stars cub-"+kind;
 card.addEventListener("click",halt,true);            /* un toucher sur l’accueil : la mascotte se range tout de suite */
 cur.t=setTimeout(function(){run=null;stop()},dur+60-from);
 cur.iv=setInterval(function(){var c=cur;if(!c)return;if(!document.body.contains(c.root)){stop();return}if(document.hidden||c.root.offsetParent===null)halt()},200);
}
/* Pose le lionceau sur le bord du gros bouton « go » de la carte. gs : le bouton ne va pas jusqu’au bord de la ligne.
   room (écran de fin) : la ligne des boutons descend un peu pour lui laisser sa place, aucun texte n’est resserré. */
function attach(card,go,gs,room){
 var row=go.parentNode;
 css();
 if(!/(^| )has-cub( |$)/.test(card.className))card.className+=" has-cub";if(!/(^| )cub-host( |$)/.test(row.className))row.className+=" cub-host";
 var olds=row.querySelectorAll(".cub,.cub-stars"),oi;for(oi=0;oi<olds.length;oi++)row.removeChild(olds[oi]);
 var root=document.createElement("div");root.className="cub";root.setAttribute("aria-hidden","true");root.innerHTML=SVG;paintOutfit(root.querySelector(".c-outfit"),outfit);
 var stars=document.createElement("div");stars.className="cub-stars";stars.setAttribute("aria-hidden","true");stars.innerHTML="<i>"+STAR+"</i><i>"+STAR+"</i><i>"+STAR+"</i>";
 row.appendChild(root);row.appendChild(stars);
 /* Accueil GS : le gros bouton ne va pas jusqu’au bord de la ligne, le lionceau se cale sur son bord droit */
 function place(){try{var off=row.clientWidth-(go.offsetLeft+go.offsetWidth);root.style.right=stars.style.right="";if(gs&&off>4&&go.offsetParent===row){var sr=parseFloat(getComputedStyle(stars).right)||0;root.style.right=(off+1)+"px";stars.style.right=(off+sr)+"px";
   /* un texte qui irait sous le lionceau passe à la ligne avant lui (place gardée dès l’affichage) */
   var cl=root.getBoundingClientRect(),ks=card.children,k,t,rg,tr;
   for(k=0;k<ks.length&&!room;k++){t=ks[k];if(t===row||!/^(H2|P)$/.test(t.tagName))continue;t.style.paddingRight="";
    rg=document.createRange();rg.selectNodeContents(t);tr=rg.getBoundingClientRect();
    if(tr.bottom>cl.top+4&&tr.right>cl.left-6)t.style.paddingRight=Math.ceil(t.getBoundingClientRect().right-cl.left+8)+"px"}
  }}catch(e){}}
 if(room)try{row.style.marginTop=Math.max(parseFloat(getComputedStyle(row).marginTop)||0,root.offsetHeight-6)+"px"}catch(e){}
 place();
 if(lastPlace)window.removeEventListener("resize",lastPlace);lastPlace=place;window.addEventListener("resize",place);
 return {root:root,stars:stars};
}
/* card : la carte « Bonjour » ; o : {sid, wait} (wait = une autre scène passe d’abord). Renvoie "anime", "vignette" ou "". */
function mount(card,o){
 o=o||{};
 if(!card||!card.querySelector)return "";
 var go=card.querySelector(".home-act-row .home-next"),gs=!go;if(gs)go=card.querySelector(".row > .go-next");if(!go)return "";   /* accueil CP, sinon accueil GS */
 var a=attach(card,go,gs),root=a.root,stars=a.stars;
 last={root:root,stars:stars,card:card};
 if(reduced()||o.wait)return "vignette";
 var id=o.sid==null?"":hash("zoo|"+o.sid),force=forced&&!forcedDone;
 if(run&&run.id===(id||"force")&&Date.now()-run.t0<DUR-150){animate(root,stars,card,run.id,Date.now()-run.t0);return "anime"}
 var hello=!force&&!!id&&seen(id)&&away(id)>=AWAY;      /* de retour après plusieurs jours : il fait coucou */
 if(!force&&!hello&&(!id||seen(id)))return "vignette";
 /* On attend que le lionceau soit visible (pas sous un message, une scène ou la visite guidée de la démo) */
 function begin(){
  if(hello){animate(root,stars,card,id,0,"hello");return true}
  if(force){forcedDone=true;animate(root,stars,card,id||"force");return true}
  if(seen(id))return true;
  if(!mark(id))return true;away(id);  /* rien n’a pu être gardé : pas d’animation, elle reviendrait à chaque fois */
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
var last=null,reactIv=0;
var NAMES={joie:"joy",courage:"cheer",coucou:"hello"};
function replay(k){if(!last||!document.body.contains(last.root))return false;animate(last.root,last.stars,last.card,"rejoue",0,NAMES[k]||k);return true}
/* Gros bouton de l’écran de fin affiché (pas l’accueil, pas une fenêtre par-dessus) */
function endGo(){
 var bs=document.querySelectorAll("section[id^='v-'] .card button.go-next,section#view .card button.go-next"),i,b,c;
 for(i=0;i<bs.length;i++){b=bs[i];if(b.offsetParent===null)continue;c=b.parentNode;while(c&&!/(^| )card( |$)/.test(c.className||""))c=c.parentNode;
  if(!c||/(^| )home-hero( |$)/.test(c.className)||c.querySelector(".cub"))continue;return {go:b,card:c}}
 return null;
}
/* Fin d’un exercice : ok = réussi (joie) ou non (encouragement). L’écran de fin est dessiné juste après l’appel. */
function react(ok){
 clearInterval(reactIv);
 if(reduced())return;
 var kind=ok?"joy":"cheer",n=0,a=null,card=null;
 function tick(){
  n++;if(n>60){clearInterval(reactIv);return}
  if(!a){if(n>12){clearInterval(reactIv);return}var e=endGo();if(!e)return;try{card=e.card;a=attach(card,e.go,true,true);last={root:a.root,stars:a.stars,card:card}}catch(x){clearInterval(reactIv);return}}
  if(!document.body.contains(a.root)||a.root.offsetParent===null){clearInterval(reactIv);return}
  if(clear(a.root,card)){clearInterval(reactIv);animate(a.root,a.stars,card,"reaction",0,kind)}
 }
 setTimeout(function(){tick();if(n<=60&&(a||n<=12))reactIv=setInterval(tick,200)},0);
}
document.addEventListener("visibilitychange",function(){if(document.hidden)halt()});
window.ZooCub={outfits:OUTFITS,loadOutfit:loadOutfit,previewOutfit:previewOutfit,season:season,mount:mount,react:react,replay:replay,stop:halt,playing:function(){return !!cur},DUR:DUR};
})();
