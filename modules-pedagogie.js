/* Le module organise des réglages réels. L’aperçu ne lance ni activité ni enregistrement. */
(function () {
  "use strict";
  var cfg = window.ZooModuleContext, root = document.getElementById("pedaModules");
  if (!cfg || !root) return;
  var tools = [
    {id:"lire",ico:"📖",name:"Apprendre à lire",desc:"Les sons au CP, les groupes de lettres en GS."},
    {id:"vocab",ico:"🗂️",name:"Apprendre du vocabulaire",desc:"Les imagiers du corpus : les voir, les ordonner, les mettre au parcours.",direct:true},
    {id:"infer",ico:"🧠",name:"Apprendre à faire des inférences",desc:"Des histoires à écouter, une question, la réponse à trouver.",direct:true},
    {id:"ductus",ico:"✍️",name:"Apprendre à écrire les lettres",desc:"Le geste de chaque lettre attachée : modèle animé, puis tracé au doigt.",direct:true},
    {id:"nombres",ico:"🔢",name:"Apprendre la numération",desc:"Des nombres de la GS au CE1.",math:true},
    {id:"addition",ico:"➕",name:"Apprendre à additionner",desc:"Des petits calculs aux techniques plus avancées.",math:true},
    {id:"soustraction",ico:"➖",name:"Apprendre à soustraire",desc:"Retirer, comparer et calculer.",math:true},
    {id:"resous",ico:"🧩",name:"Apprendre à résoudre des problèmes",desc:"Choisir la bonne opération selon la situation.",math:true},
    {id:"echecs",ico:"♟️",name:"J’apprends les échecs",desc:"Du lionceau sur l’échiquier au cavalier.",math:true},
    /* tables de multiplication du CE1 (16/12/2026) : ouvre directement le choix des tables (Progressions › CE1), où l’on peut aussi les visualiser */
    {id:"mult",ico:"✖️",name:"Apprendre les tables de multiplication",desc:"Au CE1 : les tables de 1 à 12, puis le puzzle du lionceau.",math:true,open:function(){stop();window.CalcTeacher.moduleOpen("prog-ce1");}}
  ];
  var view=1, active=null, grade="cp", stage="", cls="", timer=0, frame=-1, notice="", error=false, busy=false, math=null, used=null;
  var vocabRequested=false, mathRequested=false;
  var names={nombres:"Écouter les nombres",addition:"Addition",soustraction:"Soustraction",resous:"Je résous",compare:"Je compare",place:"Je place",gs:"Numération GS"};
  function newEl(tag, klass, txt) { var n=document.createElement(tag); if(klass)n.className=klass; if(txt!=null)n.textContent=txt; return n; }
  function button(txt, fn, primary) { var b=newEl("button","zm-chip"+(primary?" zm-primary":""),txt); b.type="button"; b.onclick=fn; return b; }
  function stop(){clearInterval(timer);timer=0;}
  function go(v){stop();frame=-1;view=v;notice="";error=false;draw();root.scrollIntoView({block:"start"});var h=root.querySelector("h3");if(h){h.tabIndex=-1;h.focus({preventScroll:true});}}
  function changeStage(id){stage=id;stop();frame=-1;notice="";draw();}
  function state(text,err){notice=text;error=!!err;var n=root.querySelector(".zm-status");if(n){n.textContent=text;n.classList.toggle("err",error);}}
  function pickModule(t){active=t;grade="cp";stage="";cls="";math=null;mathRequested=false;used=null;go(2);
    if(t.id==="lire")cfg().ensureWorked().then(function(s){if(active===t){used=s;draw();}}).catch(function(){if(active===t){state("Impossible de vérifier quels sons ont déjà commencé.",true);}});
  }
  function tile(t){var b=newEl("button","zm-card");b.type="button";b.dataset.module=t.id;b.append(newEl("span","zm-ico",t.ico),newEl("b","",t.name),newEl("small","",t.desc));b.onclick=function(){if(t.open)t.open();else if(t.direct&&cfg().direct)cfg().direct(t.id);else pickModule(t);};return b;}
  function hero(label,title,body){var n=newEl("div","zm-hero");n.append(newEl("small","zm-kicker",label),newEl("h3","",title),newEl("p","zm-copy",body));return n;}
  function chips(items, current, onPick, aria){var rail=newEl("div","zm-rail");rail.setAttribute("role","group");rail.setAttribute("aria-label",aria||"Étapes de la progression");
    items.forEach(function(s,i){var b=button("",function(){onPick(s.id);});b.dataset.id=s.id;b.setAttribute("aria-selected",String(s.id===current));b.setAttribute("role","option");b.append(newEl("span","zm-num",""+(i+1)),document.createTextNode(s.title));rail.append(b);});rail.setAttribute("role","listbox");return rail;}
  function box(title,cls2){var b=newEl("section","zm-box"+(cls2?" "+cls2:""));b.append(newEl("h4","",title));return b;}
  function control(label, fn, disabled, aria){var b=button(label,fn);b.disabled=!!disabled;if(aria)b.setAttribute("aria-label",aria);return b;}
  function swap(ids,id,n){var a=ids.slice(),i=a.indexOf(id),j=i+n;if(i<0||j<0||j>=a.length)return ids;var t=a[i];a[i]=a[j];a[j]=t;return a;}
  function activeStages(){
    var c=cfg(),E=window.CalcEngine,m=active.id;
    if(m==="lire"){
      if(grade==="gs")return c.gs.groups.map(function(g,i){return {id:g,title:"Groupe "+(i+1)+" · "+g.split("").join(" ")};});
      return c.sounds.filter(function(s){return !s.retired;}).map(function(s){return {id:s.id,title:s.label};});
    }
    if(m==="vocab"){var all=window.ZooVocabulary.catalog;return ZooExo.vocabOrderOf(all.map(function(b){return b.id;}),window.pedaVocabOrder,window.pedaVocabSkip).map(function(id){return {id:id,title:ZooVocabulary.get(id).title};});}
    if(m==="echecs")return chessOrder().map(function(id){return {id:id,title:E.levelInfo("echecs",id).label};});
    if(m==="nombres"&&grade==="gs")return ZooGSData.RANGES.map(function(r,i){return {id:"gs"+i,title:r[0]+" à "+r[1],num:i+1};});
    if(m==="nombres"&&grade==="ce1")return E.ce1Levels((window.pedaCe1Cfg||{}).calcul?.nombres).map(function(id){return {id:id,title:E.levelInfo("nombres",id).label};});
    if(m==="resous")return E.XLEVELS.resous.map(function(l){return {id:l.id,title:l.label};});
    return E.paliers().filter(function(p){return p.steps.some(function(s){return s.act===m;});}).map(function(p){return {id:p.id,title:E.levelInfo("nombres",p.id).label,steps:p.steps};});
  }
  function chooseGrade(){
    if(active.id!=="lire"&&active.id!=="nombres")return null;
    var rr=newEl("div","zm-tools"), label=newEl("span","","Niveau : ");rr.append(label);
    (active.id==="lire"?["gs","cp"]:["gs","cp","ce1"]).forEach(function(g){var b=button(g.toUpperCase(),function(){grade=g;stage="";stop();frame=-1;draw();});b.setAttribute("aria-pressed",String(g===grade));if(g===grade)b.classList.add("zm-primary");rr.append(b);});
    return rr;
  }
  function chessEntry(){
    var c=cfg(),e=cls&&c.calcPaths.classes[cls];return e&&e.steps.indexOf("echecs")>=0?e:null;
  }
  function chessOrder(){var e=chessEntry();return CalcEngine.chessClean(e&&e.chess,!!(e&&e.chessV===2));}
  function chessSave(list,activate){
    var c=cfg(), prior=cls&&c.calcPaths.classes[cls];if(!cls||!c.classes.some(function(x){return x.id===cls;}))return;
    if(!activate&&!chessEntry())return;
    if(!c.canSave)return state("Réglages non chargés. Actualisez la page avant de modifier.",true);
    /* sans parcours enregistré : le parcours habituel de la classe (avec les tables si elle a des élèves de CE1), puis les échecs */
    var usual=window.CalcTeacher&&window.CalcTeacher.classUsual?window.CalcTeacher.classUsual(cls):null;
    var steps=prior?prior.steps.slice():(Array.isArray(usual)&&usual.length?usual:CalcEngine.PATH_ACTS).slice(),all=prior?prior.all.slice():steps.concat(CalcEngine.PATH_ACTS.filter(function(a){return steps.indexOf(a)<0;}));
    if(steps.indexOf("echecs")<0)steps.push("echecs");if(all.indexOf("echecs")<0)all.push("echecs");
    c.calcPaths.classes[cls]={steps:steps,all:all,chess:list.slice(),chessV:2};c.save();draw();
  }
  function chessScope(host) {
    var c=cfg(),sel=newEl("select");sel.setAttribute("aria-label","Classe du module d’échecs");
    var none=newEl("option","","Parcours du Zoo · aperçu");none.value="";sel.append(none);
    c.classes.forEach(function(x){var o=newEl("option","","Classe "+x.name);o.value=x.id;sel.append(o);});
    sel.value=cls;sel.onchange=function(){cls=sel.value;changeStage("");};
    host.append(newEl("p","zm-copy","Choisissez une classe pour modifier les étapes réellement proposées. Les parcours propres à un élève gardent la priorité."),sel);
    if(cls&&!chessEntry())host.append(button("Ajouter le module au parcours de cette classe",function(){chessSave(chessOrder(),true);},true));
    host.append(button("Gérer les élèves dans Ma classe",c.classHome));
  }
  function legacy(sub,prog){stop();cfg().legacy(sub,prog);}
  function mathLoad(){
    if(math||mathRequested||!window.CalcTeacher)return;
    mathRequested=true;window.CalcTeacher.moduleSettings().then(function(s){math=s;draw();}).catch(function(){mathRequested=false;state("Impossible de charger les réglages de maths.",true);});
  }
  function mathToggle(row,on){
    if(busy)return;
    if(row.act==="resous"||row.act==="compare"||row.act==="place"){
      var x=window.pedaXact[row.act], visible=CalcEngine.xLevels(row.act,window.pedaXact);
      if(!on&&visible.length<=1)return state("Gardez au moins une étape dans cette activité.",true);
      x.off=on?x.off.filter(function(id){return id!==row.id;}):x.off.concat(row.id);cfg().save();draw();return;
    }
    busy=true;draw();
    CalcTeacher.moduleStep(row.act,row.id,on).then(function(s){math=s;busy=false;draw();state("Sélection enregistrée.");}).catch(function(e){busy=false;draw();state(e.message||"Sélection non enregistrée.",true);});
  }
  /* Données et garde-fou communs à l’éditeur historique et au Catalogue. */
  function saveCpSoundList(id,a,stillOpen){
    return Promise.resolve().then(function(){return cfg().ensureWorked();}).then(function(worked){
      if(stillOpen&&!stillOpen())return {worked:worked};
      if(worked.has(id))return {worked:worked,error:"Ce son a déjà été commencé ; son parcours est protégé."};
      var c=cfg(),clean=ZooExo.pathClean(a);
      if(!c.canSave||!c.sounds.some(function(s){return s.id===id&&!s.retired;}))return {worked:worked,error:"Ce son n’est plus disponible. Aucun réglage modifié."};
      if(!clean.length)return {worked:worked,error:"Gardez au moins une activité."};
      if(!c.paths.moduleBySound)c.paths.moduleBySound={};
      if(clean.join()===ZooExo.PATH_ACTS.join())delete c.paths.moduleBySound[id];else c.paths.moduleBySound[id]=clean;
      c.save();
      return {worked:worked};
    });
  }
  function changeSoundList(id,a){
    if(busy||!used||used.has(id)||!cfg().canSave)return;
    busy=true;draw();
    saveCpSoundList(id,a).then(function(r){used=r.worked;busy=false;draw();if(r.error)state(r.error,true);})
      .catch(function(){busy=false;draw();state("Impossible de vérifier les réussites. Aucun réglage modifié.",true);});
  }
  function cpReadingRows(st){
    var c=cfg();
      var act=(c.paths.moduleBySound||{})[st.id]||ZooExo.PATH_ACTS;
      return act.concat(Object.keys(c.names).filter(function(a){return (ZooExo.PATH_ACTS.indexOf(a)>=0||ZooExo.PATH_EXTRA.indexOf(a)>=0)&&act.indexOf(a)<0;})).map(function(a){
        var can=a==="phono"?ZooExo.phonoOffered(st.id,c.sounds.filter(function(s){return !s.retired;})):a==="ductus"?!!(window.ZooDuctus&&ZooDuctus.forSound(st.id,window.pedaDuctus).length):true;
        return {id:a,title:c.names[a],on:act.indexOf(a)>=0,available:can};
      });
  }
  function rowsFor(st){
    var id=active.id,c=cfg(),E=window.CalcEngine;
    if(id==="lire"&&grade==="gs")return gsList(st.id).map(function(a){return {id:a,title:ZooGSData.COMP[a].nom,on:true};});
    if(id==="lire")return cpReadingRows(st);
    if(id==="vocab")return [{id:st.id,title:"J’apprends des mots · "+st.title,on:true}];
    if(id==="echecs")return [{act:"echecs",id:st.id,title:st.title,on:true}];
    if(id==="nombres"&&grade==="gs")return ZooGSData.calcPath(ZooGSData.calcConfig(window.pedaGsCfg)).filter(function(x){return x.step.range===st.num;}).map(function(x){return {act:"gs",id:x.step.key,title:ZooGSData.calcStepLabel(x.step),on:true};});
    if(id==="nombres"&&grade==="ce1")return [{act:"nombres",id:st.id,title:"Écouter et reconnaître les nombres",on:true}];
    if(id==="resous")return [{act:"resous",id:st.id,title:st.title,on:E.xLevels("resous",window.pedaXact).indexOf(st.id)>=0}];
    var cands=(st.steps||[]).slice(),pals=E.paliers();
    ["resous","compare","place"].forEach(function(a){E.XLEVELS[a].forEach(function(o){if(pals[E.xPalier(o.cap)]?.id===st.id)cands.push({act:a,id:o.id});});});
    return cands.map(function(r){var special=E.PATH_EXTRA.indexOf(r.act)>=0;
      return {act:r.act,id:r.id,title:names[r.act]+" · "+E.levelInfo(r.act,r.id).label,required:E.isRequired(r.id),on:special?E.xLevels(r.act,window.pedaXact).indexOf(r.id)>=0:E.missionLevels(r.act,math?.levels?.[r.act]).indexOf(r.id)>=0};});
  }
  function gsList(id){var x=cfg().gs;return x.byGroup&&x.byGroup[id]||ZooGSData.lectureDefaults(x);}
  function gsSave(id,acts){
    if(!cfg().canSave)return state("Réglages non chargés. Actualisez la page avant de modifier.",true);
    var c=cfg().gs;
    if(!c.byGroup)c.byGroup={};
    if(acts.join()===ZooGSData.lectureDefaults(c).join())delete c.byGroup[id];else c.byGroup[id]=acts;
    window.pedaGsCfg=Object.assign({},window.pedaGsCfg||{},{lecture:c});cfg().save();draw();
  }
  function readRows(h,selected,embedded){
    var isGs=!embedded&&grade==="gs", c=cfg(),rs=embedded?cpReadingRows(selected):rowsFor(selected),
      order=isGs?gsList(selected.id):rs.filter(function(a){return a.on;}).map(function(a){return a.id;});
    if(isGs){rs=order.concat(ZooGSData.LECTURE_ACTS.filter(function(a){return order.indexOf(a)<0;})).map(function(a){return {id:a,title:ZooGSData.COMP[a].nom,on:order.indexOf(a)>=0};});}
    var locked=!c.canSave||(embedded?embedded.locked:!isGs&&(!used||used.has(selected.id)||busy)),listed=newEl("ol","zm-list");
    function change(next){if(!next.length)return;if(embedded){embedded.change(next);return;}isGs?gsSave(selected.id,next):changeSoundList(selected.id,next);}
    h.append(newEl("p","zm-copy","Ces activités composent le parcours par défaut pour cette étape. Les choix propres à une classe ou à un élève restent prioritaires."));
    if(locked&&!embedded)h.append(newEl("p","zm-copy",used&&used.has(selected.id)?"Ce son a déjà été commencé : son parcours est protégé.":"Vérification des réglages…"));
    rs.forEach(function(r,i){var li=newEl("li","zm-row"),t=newEl("strong","",r.title),bar=newEl("div","zm-tools");li.dataset.act=r.id;
      if(r.on){bar.append(control("↑",function(){change(swap(order,r.id,-1));},locked||i===0,"Monter "+r.title),control("↓",function(){change(swap(order,r.id,1));},locked||i>=order.length-1,"Descendre "+r.title));}
      bar.append(control(r.on?"Retirer":"+ Ajouter",function(){change(r.on?order.filter(function(a){return a!==r.id;}):order.concat(r.id));},locked||r.on&&order.length===1,r.on?"Retirer "+r.title:"Ajouter "+r.title));
      if(r.on&&!isGs&&!embedded)bar.append(button("Contenu",function(){cfg().readingItem(selected.id,r.id);}));
      if(r.available===false)t.append(newEl("small","zm-copy"," Pas de série pour ce son."));
      li.append(t,bar);listed.append(li);
    });h.append(listed);
  }
  function mathRows(h,selected){
    var id=active.id,rs=rowsFor(selected);
    if(id!=="echecs"&&id!=="resous"&&!math&&grade==="cp"){mathLoad();h.append(newEl("p","zm-copy","Chargement des réglages réels…"));return;}
    if(id==="echecs")h.append(newEl("p","zm-copy","Cette compétence se travaille avec une activité. Sa place et sa présence se règlent dans la frise précédente."));
    else h.append(newEl("p","zm-copy",grade==="cp"?"Ces étapes sont disponibles pour les classes qui suivent l’activité correspondante. Les prérequis du Zoo restent en place.":"Les activités de ce niveau gardent leurs propres prérequis."));
    var list=newEl("ol","zm-list");rs.forEach(function(r){var li=newEl("li","zm-row"),bar=newEl("div","zm-tools");li.dataset.act=r.id;
      li.append(newEl("strong","",r.title));
      if(id!=="echecs"&&grade==="cp")bar.append(control(r.required?"Prérequis":r.on?"Proposée · retirer":"+ Proposer",function(){mathToggle(r,!r.on);},r.required||busy,r.on?"Retirer "+r.title:"Proposer "+r.title));
      if(r.act==="echecs"||grade==="cp"&&CalcEngine.PATH_ACTS.indexOf(r.act)>=0)bar.append(button("Contenu",function(){stop();CalcTeacher.moduleOpen("contenu",r.act,r.id);}));
      if(r.act==="resous"||r.act==="compare"||r.act==="place")bar.append(button("Essayer",function(){stop();window.ZooExercisePreview("labo-calcul.html",{act:r.act,id:r.id,settings:{},xact:window.pedaXact});}));
      if(id==="echecs")bar.append(button("Essayer",function(){stop();window.ZooExercisePreview("labo-calcul.html",{act:"echecs",id:r.id,settings:{},items:window.pedaCalcItems["echecs:"+r.id]});}));
      li.append(bar);list.append(li);
    });h.append(list);
    if(grade!=="cp")h.append(button("Régler les activités du niveau",function(){stop();CalcTeacher.moduleOpen("prog-"+grade);}));
  }
  function drawPreview(host,stages,sel) {
    var all=stages.slice(Math.max(0,stages.findIndex(function(x){return x.id===sel.id;})),Math.max(0,stages.findIndex(function(x){return x.id===sel.id;}))+3);
    var flow=[].concat.apply([],all.map(function(s){return rowsFor(s).filter(function(r){return r.on&&r.available!==false&&(!active.math||grade!=="cp"||active.id==="echecs"||active.id==="resous"||CalcEngine.PATH_ACTS.indexOf(r.act)>=0);}).map(function(r){return {stage:s.title,title:r.title};});}));
    var label=newEl("p","zm-mission","Prêt à suivre le parcours"), detail=newEl("p","zm-copy","La simulation ne modifie aucun résultat.");
    label.setAttribute("aria-live","polite");host.append(label,detail);
    var bar=newEl("div","zm-tools"),play=button("▶ Voir comme un élève",function(){
      if(timer){stop();play.textContent="▶ Reprendre";return;}
      if(frame>=flow.length-1)frame=-1;
      next();if(frame<flow.length-1){timer=setInterval(function(){if(!host.isConnected||!root.getClientRects().length){stop();return;}next();},1350);play.textContent="Ⅱ Pause";}
    },true);
    var one=button("Un pas",function(){stop();if(frame>=flow.length-1)frame=-1;next();}),again=button("Rejouer",function(){stop();frame=-1;next();});
    play.disabled=one.disabled=again.disabled=!flow.length;bar.append(play,one,again);host.append(bar);
    var list=newEl("ol","zm-list");host.append(list);
    function paint(){
      var last=list.querySelector(".zm-cub"), before=last&&last.getBoundingClientRect();
      var offset=Math.max(0,frame-3),cells=flow.slice(offset,offset+7).map(function(x,i){var li=newEl("li","zm-row",x.title);li.dataset.now=String(i+offset===frame);return li;});
      list.replaceChildren.apply(list,cells);
      if(!flow[frame])return;
      label.textContent="Ma mission · "+flow[frame].title;detail.textContent="Étape : "+flow[frame].stage;
      if(cells[frame-offset]){var cub=newEl("span","zm-cub","🦁");cub.setAttribute("aria-hidden","true");cells[frame-offset].append(cub);if(window.ZooCub){cub.textContent="";ZooCub.previewOutfit(cub,"none");var svg=cub.querySelector("svg");if(svg)svg.setAttribute("viewBox","15 12 70 66");}
        if(before&&cub.animate&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches){var y=before.top-cub.getBoundingClientRect().top;cub.animate([{transform:"translateY("+y+"px)"},{transform:"translateY(0)"}],{duration:380,easing:"ease-out"});}}
    }
    function next(){if(frame<flow.length-1)frame++;paint();if(frame>=flow.length-1){stop();play.textContent="▶ Rejouer l’aperçu";}else if(!timer)play.textContent="▶ Voir comme un élève";}
    paint();
  }
  function draw(){
    stop();while(root.firstChild)root.removeChild(root.firstChild);root.className="zm";root.dataset.tone=active&&active.math?"math":"fr";
    var isMath=!!(window.CalcTeacher&&CalcTeacher.modulesReady&&CalcTeacher.modulesReady());
    root.dataset.view=view===1||!active?"home":"editor";
    var how=document.getElementById("pedaLegacy");if(how)how.hidden=!(view===1||!active);   /* « 2 · Module : Comment on l’apprend ? » seulement sur l’accueil des modules */
    if(view===1||!active){
      root.append(hero("1 · Module","Qu’est-ce qu’on apprend ?","Choisissez un module : vous verrez ses étapes, puis les activités que l’élève fera à chacune."));
      [false,true].forEach(function(mathGroup){if(mathGroup&&!isMath)return;var h=newEl("h4","zm-section",mathGroup?"➕ Maths":"📖 Français"),grid=newEl("div","zm-grid");
        tools.filter(function(t){return !!t.math===mathGroup;}).forEach(function(t){grid.append(tile(t));});root.append(h,grid);});return;
    }
    var trail=newEl("nav","zm-trail");trail.setAttribute("aria-label","Réglage pédagogique");
    ["1 · Module","2 · Étapes","3 · Activités"].forEach(function(x,i){var b=button(x,function(){go(i+1);});if(view===i+1)b.setAttribute("aria-current","step");trail.append(b);});root.append(trail);
    root.append(hero(active.ico+" "+active.name,view===2?"Ordonner les étapes":"Composer les activités",
      view===2?"La progression dit ce que l’élève apprend, et dans quel ordre.":"Choisissez ce que l’élève fait à cette étape, puis suivez le lionceau."));
    var levels=chooseGrade();if(levels)root.append(levels);
    if(active.id==="echecs")chessScope(root);
    var stages=activeStages(),idx=stages.findIndex(function(s){return s.id===stage;});if(idx<0)idx=0;
    var sel=stages[idx];if(sel)stage=sel.id;
    if(view===2){
      root.append(chips(stages,stage,changeStage));
      var b=box(sel?sel.title:"Aucune étape");root.append(b);
      if(active.id==="lire"&&grade==="cp"){
        var c=cfg(),t=newEl("div","zm-tools");
        function move(n){
          var chosen=sel.id;Promise.resolve(cfg().moveSound(chosen,stages[idx+n].id)).then(function(){if(active?.id==="lire"){draw();var m=document.getElementById("soundOrderFeedback");if(m&&m.textContent)state(m.textContent,true);}});
        }
        if(sel)t.append(control("↑ Monter",function(){move(-1);},idx===0||!used||used.has(sel.id)||idx>0&&used.has(stages[idx-1].id)),control("↓ Descendre",function(){move(1);},idx>=stages.length-1||!used||used.has(sel.id)||idx<stages.length-1&&used.has(stages[idx+1].id)));
        t.append(button("Retirer ou réactiver des sons",function(){cfg().pickSound(sel&&sel.id);legacy("sons","sons");}));b.append(t);
        b.append(newEl("p","zm-copy","Les sons déjà travaillés gardent leur place."));
      }else if(active.id==="vocab"){
        if(!stages.length&&!vocabRequested){vocabRequested=true;cfg().fetchVocabulary().then(draw).catch(function(){state("Impossible de charger les imagiers.",true);});}
        var vt=newEl("div","zm-tools"),ids=stages.map(function(s){return s.id;});
        if(sel)vt.append(control("↑ Monter",function(){cfg().setVocab(swap(ids,sel.id,-1),window.pedaVocabSkip);draw();},idx===0),control("↓ Descendre",function(){cfg().setVocab(swap(ids,sel.id,1),window.pedaVocabSkip);draw();},idx===stages.length-1));
        vt.append(button("Retirer ou remettre des imagiers",function(){legacy("sons","vocab");}));b.append(vt);
      }else if(active.id==="echecs"){
        var ct=newEl("div","zm-tools"),ch=chessOrder(),ed=!!chessEntry();
        if(sel)ct.append(control("↑ Monter",function(){chessSave(swap(ch,sel.id,-1));},!ed||idx===0),control("↓ Descendre",function(){chessSave(swap(ch,sel.id,1));},!ed||idx===stages.length-1),
          control("Retirer cette étape",function(){chessSave(ch.filter(function(k){return k!==sel.id;}));},!ed||ch.length===1));
        CalcEngine.XLEVELS.echecs.filter(function(x){return ch.indexOf(x.id)<0;}).forEach(function(x){ct.append(button("+ "+x.label,function(){chessSave(ch.concat(x.id));}));});b.append(ct);
      }else if(active.id==="lire")b.append(button("Modifier les groupes de lettres",function(){legacy("gslettres");}));
      else if(grade!=="cp")b.append(button("Régler les étapes de ce niveau",function(){CalcTeacher.moduleOpen("prog-"+grade);}));
      else b.append(newEl("p","zm-copy",active.id==="resous"?"Le Zoo suit l’ordre des niveaux. Choisissez les séries proposées à l’écran suivant.":"L’ordre des paliers suit les prérequis du Zoo. Choisissez les activités et exercices proposés à l’écran suivant."));
      if(sel)b.append(button("Voir les activités de cette étape →",function(){go(3);},true));
    }else if(sel){
      root.append(chips(stages,stage,changeStage,"Choisir une étape à composer"));
      var grid=newEl("div","zm-cols"),left=box(sel.title),right=box("🐾 Aperçu élève","tint");grid.append(left,right);root.append(grid);
      if(active.id==="lire")readRows(left,sel);
      else if(active.id==="vocab"){left.append(newEl("p","zm-copy","Activité : J’apprends des mots. Elle utilise cet imagier quand elle fait partie du parcours de l’élève."),button("Voir l’éditeur d’imagiers",function(){legacy("decroches");}));}
      else mathRows(left,sel);
      drawPreview(right,stages,sel);
    }else root.append(newEl("p","zm-copy","Aucune étape disponible."));
    var note=newEl("p","zm-status"+(error?" err":""),notice);note.setAttribute("role","status");root.append(note);
  }
  /* Les tuiles du vocabulaire et des inférences ouvrent leur vue existante ; l’ordre des imagiers reste ici (bouton « Ordonner les imagiers » du corpus). */
  function mountCpProgression(id,host){
    var worked=null,closed=false,pending=false;
    var rows=newEl("div"),status=newEl("p","cat-msg","Vérification des réglages…");
    status.setAttribute("role","status");host.append(rows,status);
    function say(msg,err){status.textContent=msg;status.className="cat-msg"+(err?" err":"");}
    function paint(key){
      if(closed)return;
      while(rows.firstChild)rows.removeChild(rows.firstChild);
      readRows(rows,{id:id},{locked:pending||!worked||worked.has(id),change:change});
      if(key){
        var next=Array.prototype.find.call(rows.querySelectorAll("button"),function(b){return !b.disabled&&(b.getAttribute("aria-label")||b.textContent)===key;});
        if(next)next.focus();
      }
    }
    function change(next){
      if(closed||pending||!worked||worked.has(id)||!cfg().canSave)return;
      var trigger=document.activeElement,key=trigger&&rows.contains(trigger)&&(trigger.getAttribute("aria-label")||trigger.textContent);
      pending=true;paint();say("Vérification de ce son…");
      saveCpSoundList(id,next,function(){return !closed;}).then(function(r){
        if(closed)return;worked=r.worked;pending=false;paint(key);say(r.error||"Modification prise en compte. Enregistrement automatique.",!!r.error);
      }).catch(function(){if(closed)return;pending=false;paint(key);say("Vérification impossible. Aucun réglage modifié.",true);});
    }
    paint();
    Promise.resolve().then(function(){return cfg().ensureWorked();}).then(function(s){if(closed)return;worked=s;paint();say(s.has(id)?"Ce son a déjà été commencé : son parcours est protégé.":"");})
      .catch(function(){if(!closed)say("Vérification impossible. Fermez puis rouvrez pour réessayer.",true);});
    return function(){closed=true;};
  }
  window.ZooModules={draw:draw,mountCpProgression:mountCpProgression,home:function(){if(view!==1){view=1;active=null;stop();draw();}},open:function(id){var t=tools.filter(function(x){return x.id===id;})[0];if(t)pickModule(t);}};draw();
})();
