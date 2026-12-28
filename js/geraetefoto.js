/* Cans Fitness App – Trainingsgerät fotografieren: eigene Übung mit Foto anlegen oder Foto + Gewichtsstufen an eine Übung hängen.
   Ablauf: 1) Foto vom Gerät, optional vom Gewichtsblock  2) Analyse per KI-Schlüssel oder über die ChatGPT-/Gemini-App
   3) Ergebnis prüfen und anpassen  4) speichern (Foto in IndexedDB, Übung in M.custom, Stufen in M.stacks, optional in den Plan).
   Klassisches Skript: teilt sich den globalen Gültigkeitsbereich mit den anderen Dateien in js/; Reihenfolge in index.html beachten. */

/* ---------- Anzeige ---------- */
const exPhoto=exId=>M.photos&&M.photos[exId];
const photoThumb=(ex,cls)=>{const p=ex&&exPhoto(ex.id);return p&&p.thumb?`<img class="exphoto ${cls||""}" src="${p.thumb}" alt="Foto: ${esc(ex.n)}" loading="lazy">`:""};
let PHURL=[];
function freePhotoUrls(){PHURL.forEach(u=>URL.revokeObjectURL(u));PHURL=[]}
/* Großes Foto nachladen (erst Vorschaubild, dann Original aus IndexedDB) */
async function fillPhoto(el,id){if(!el||!id)return;try{const b=await Media.get(id);if(b&&el.isConnected){const u=URL.createObjectURL(b);PHURL.push(u);el.src=u}}catch(e){}}
function photoBlock(ex){const p=exPhoto(ex.id);if(!p)return"";
 setTimeout(()=>{fillPhoto($("#exPh1"),p.id);if(p.id2)fillPhoto($("#exPh2"),p.id2)},0);
 return`<div class="card exphotocard"><img id="exPh1" src="${p.thumb}" alt="Foto: ${esc(ex.n)}">${p.id2?`<img id="exPh2" src="${p.thumb2||p.thumb}" alt="Gewichtsblock">`:""}</div>`}

/* Gewichtsstufen-Karte in der Anleitung (für alle Übungen mit Gewicht) */
function stackCard(ex){if(!ex||ex.kind==="bw"||PL.isCardio(ex.id))return"";const st=(M.stacks||{})[ex.id];
 if(SH&&SH.stEdit===ex.id)return`<div class="card stack"><div class="lbl acc">${ex.kind==="db"||ex.kind==="kb"?"Verfügbare Hanteln":"Gewichtsstufen am Gerät"}</div>
  <label class="f">Alle Stufen in kg, mit Komma oder Leerzeichen getrennt<textarea id="stIn" rows="3" placeholder="z. B. 5 10 15 20 25 30 …">${(st||[]).map(v=>inNum(v)).join("  ")}</textarea></label>
  <div class="row"><button class="btn primary grow" data-act="stSave" data-id="${ex.id}">Speichern</button><button class="btn ghost grow" data-act="stCancel">Abbrechen</button></div>
  ${st?`<button class="linkbtn" data-act="stDel" data-id="${ex.id}">Stufen entfernen (wieder feste Schritte)</button>`:""}</div>`;
 return`<div class="card stack"><div class="row"><div class="lbl acc grow">${ex.kind==="db"||ex.kind==="kb"?"Verfügbare Hanteln":"Gewichtsstufen am Gerät"}</div><button class="btn sm ghost" data-act="stEdit" data-id="${ex.id}">Bearbeiten</button></div>
  ${st?`<div class="small">${st.length} Stufen: <span class="num">${fmtStack(st)}</span></div><div class="small muted">Empfehlungen und Anpassungen im Training nutzen genau diese Werte.</div>`
  :`<div class="small muted">Noch keine hinterlegt: Die App rechnet mit festen Schritten (${fmt(PL.stepFor(ex)||2.5,1)} kg${ex.kind==="db"||ex.kind==="kb"?" je Hantel":""}).${ex.kind==="m"||ex.kind==="c"?" Optional: Gewichtsblock fotografieren oder Stufen eintragen, dann passen die Vorschläge genau zu deinem Gerät.":" Das passt für die meisten Studios; eigene Werte kannst du unter Bearbeiten eintragen."}</div>`}
  <button class="btn ghost block" data-act="gearNew" data-id="${ex.id}">📷 ${ex.kind==="m"||ex.kind==="c"?"Foto vom Gerät / Gewichtsblock":"Foto vom Gerät"}</button></div>`}
function fmtStack(st){if(st.length<=12)return st.map(v=>fmt(v,2)).join(" · ");return`${st.slice(0,6).map(v=>fmt(v,2)).join(" · ")} … ${st.slice(-3).map(v=>fmt(v,2)).join(" · ")} kg`}
/* "5, 10 15;20 kg" → [5,10,15,20] */
function parseStack(t){return[...new Set(String(t||"").replace(/kg|lbs?/gi," ").split(/[\s;|]+|,(?!\d)/).map(x=>parseFloat(x.replace(",","."))).filter(v=>isFinite(v)&&v>0&&v<1000))].sort((a,b)=>a-b)}

/* ---------- Gerätefoto-Fenster ---------- */
function gearLists(hint){return{hint:String(hint||"").trim(),muscles:Object.fromEntries(PL.MUSCLES.map(m=>[m,PL.MUSN[m]]).concat(["traps","forearms","lowback","adductors"].filter(m=>PL.MUSN[m]).map(m=>[m,PL.MUSN[m]]))),
 patterns:Object.keys(PL.PAT),equipment:EQ.filter(e=>e.g!=="cardio").map(e=>[e.id,e.n]),exercises:EX.filter(e=>!e.custom&&!PL.isCardio(e.id)).map(e=>[e.id,e.n])}}
const penIcon=(s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>`;
function gearSheet(attach,ctx){const c=ctx||{},G={attach:attach||null,imgs:[null,null],res:null,step:"cap",text:!!c.text};const days=M.plan&&M.plan.days||[];
 if(c.day!=null&&!isNaN(c.day)&&days[c.day]){G.day=c.day;if(c.rep!=null&&!isNaN(c.rep)&&days[c.day].items[c.rep])G.rep=c.rep}
 if(c.train&&M.active){const A=M.active,ri=c.train.rep!=null&&A.exercises[c.train.rep]?c.train.rep:null;G.train={rep:ri};
  // Standard: dauerhaft in den Plan-Tag dieses Trainings (bei Ersetzen: an die Stelle der ersetzten Übung)
  const pd=A.planDay!=null&&M.plan&&A.planId===M.plan.id&&days[A.planDay]?A.planDay:-1;G.day=pd;
  if(pd>=0&&ri!=null){const k=days[pd].items.findIndex(it=>it.ex===A.exercises[ri].ex);G.rep=k}else G.rep=-1}
 SH={gear:G};gearRender()}
function gearRender(){const G=SH&&SH.gear;if(!G)return;gearDictStop();const ex=G.attach&&EXMAP[G.attach];let body="";
 const cfg=aiCfg();
 if(G.step==="cap"&&G.text){const P=M.plan||{},days=P.days||[],ok=(G.info||"").trim().length>=3||G.imgs[0];
  const where=G.train?`<div class="small">Fürs laufende Training${G.train.rep!=null?` – statt <b>${esc((EXMAP[M.active.exercises[G.train.rep].ex]||{}).n||"")}</b>`:""}</div>`:G.day!=null&&G.day>=0&&days[G.day]?`<div class="small">Für: <b>${esc(days[G.day].name)}</b>${G.rep!=null&&G.rep>=0&&days[G.day].items[G.rep]?` – statt <b>${esc((EXMAP[days[G.day].items[G.rep].ex]||{}).n||"")}</b>`:""}</div>`:"";
  body=`${where}<div class="small muted">Beschreib die Übung in eigenen Worten, gern kurz und umgangssprachlich. ChatGPT oder Gemini macht daraus Name, Muskeln, Wiederholungsbereich und eine Anleitung. Du prüfst alles, bevor es gespeichert wird.</div>
   <label class="f">Beschreibung<textarea id="gInfo" rows="5" placeholder="z. B. „Am Kabelzug stehend, Griffe von oben seitlich nach unten vor dem Körper zusammenführen, für die untere Brust. Block bis 90 kg in 5er-Schritten.“">${esc(G.info||"")}</textarea></label>
   <button class="btn ghost block" data-act="gearDict" id="gDictBtn">${typeof micIcon==="function"?micIcon(18):"🎤"} Diktieren</button>
   ${G.imgs[0]?`<div class="card stack gearslot"><div class="row"><b class="grow">Foto (optional)</b><button class="linkbtn" data-act="gearClr" data-i="0">entfernen</button></div><img class="gearprev" src="${G.imgs[0].prev}" alt="Foto"></div>`
    :`<div class="row"><button class="btn ghost grow" data-act="gearCam" data-i="0">${camIcon(18)} Foto dazu</button><button class="btn ghost grow" data-act="gearGal" data-i="0">Aus Galerie</button></div><div class="small muted">Ein Foto ist freiwillig, hilft aber bei der Zuordnung.</div>`}
   <div id="gearGo">${gearGoBtns(cfg,ok)}</div>
   <button class="linkbtn" data-act="gearManual">Ohne KI selbst ausfüllen</button><div id="gearStat"></div>`}
 else if(G.step==="cap"){
  const slot=(i,lbl,hint)=>{const im=G.imgs[i];return`<div class="card stack gearslot"><div class="row"><b class="grow">${lbl}</b>${im?`<button class="linkbtn" data-act="gearClr" data-i="${i}">entfernen</button>`:""}</div>
   ${im?`<img class="gearprev" src="${im.prev}" alt="${lbl}">`:`<div class="small muted">${hint}</div>`}
   <div class="row"><button class="btn ${im?"ghost":"primary"} grow" data-act="gearCam" data-i="${i}">${camIcon(18)} Kamera</button><button class="btn ghost grow" data-act="gearGal" data-i="${i}">Galerie</button></div></div>`};
  body=`${ex?`<div class="small">Für: <b>${esc(ex.n)}</b> – Foto ersetzt die Animation. Ein Foto vom Gewichtsblock ist freiwillig; damit ersetzen die echten Stufen die festen Schritte.</div>`:`${G.train?`<div class="small">Fürs laufende Training${G.train.rep!=null?` – statt <b>${esc((EXMAP[M.active.exercises[G.train.rep].ex]||{}).n||"")}</b>`:""}</div>`:G.day!=null&&G.day>=0&&(M.plan||{}).days?`<div class="small">Für: <b>${esc(M.plan.days[G.day].name)}</b>${G.rep!=null?` – statt <b>${esc((EXMAP[M.plan.days[G.day].items[G.rep].ex]||{}).n||"")}</b>`:""}</div>`:""}<div class="small muted">Ein Foto vom Gerät oder der Bank genügt: Die KI erkennt die Übung und schreibt eine Anleitung. Gewichtsstufen sind freiwillig. Du prüfst alles, bevor es gespeichert wird.</div>`}
   ${slot(0,"Gerät oder Bank","Das ganze Gerät, gern mit Typenschild (z. B. gym80-Nummer). Bei Kurzhantel-Übungen reicht die Bank.")}
   ${G.imgs[1]||G.show2?slot(1,"Gewichtsblock (optional)","Nur bei Maschinen mit Steckgewicht: alle Zahlen lesbar, von oben bis unten. Die Stiftposition ist egal."):`<button class="btn ghost block" data-act="gearShow2">＋ Gewichtsblock fotografieren (optional)</button>`}
   <label class="f">Zusatzinfos (optional)<textarea id="gInfo" rows="2" placeholder="z. B. „Latzug eng, neutraler Griff“, „Technogym Selection“, „Block bis 100 kg, oben 2,5-kg-Zusatz“">${esc(G.info||"")}</textarea></label>
   <div class="small muted">Hilft der KI bei der Zuordnung: Übungsname, Hersteller, Griffvariante, Zielmuskel oder was auf dem Foto schlecht zu sehen ist.</div>
   ${G.imgs[0]||G.imgs[1]?`${cfg&&cfg.key?`<button class="btn primary block" data-act="gearAi">Mit ${esc(AI.PROVIDERS[cfg.provider].name)} analysieren</button>`:""}
    <button class="btn ${cfg&&cfg.key?"ghost":"primary"} block" data-act="gearBridge">Über ChatGPT- oder Gemini-App analysieren</button>`:""}
   <button class="linkbtn" data-act="gearManual">Ohne KI selbst ausfüllen</button><div id="gearStat"></div>`}
 else if(G.step==="bridge"){const pref=aiAppPref(),other=pref==="gemini"?"chatgpt":"gemini";
  body=`<div class="small muted">Die Analyse läuft in deiner App, mit deinem Konto und ohne API-Schlüssel.</div>
   <div class="card stack"><div class="row"><span class="tag acc">1</span><b class="grow">${G.imgs.some(Boolean)?"Fotos und Auftrag senden":"Auftrag senden"}</b></div>
    <button class="btn primary block" data-act="gearSend" data-app="${pref}">An ${AIAPPS[pref].name} senden</button>
    <button class="btn ghost block" data-act="gearSend" data-app="${other}">An ${AIAPPS[other].name} senden</button>
    <div class="small muted">${G.imgs.some(Boolean)?"Im Teilen-Menü die App wählen. Der Auftrag ist zusätzlich kopiert: Falls nur die Fotos ankommen, lange ins Textfeld tippen → Einfügen → senden.":"Der Auftrag wird kopiert und die App geöffnet: dort lange ins Textfeld tippen → Einfügen → senden."}</div><div id="brStat"></div></div>
   <div class="card stack"><div class="row"><span class="tag acc">2</span><b class="grow">Antwort übernehmen</b></div>
    <div class="small">In der App beim Datenblock (json) auf <b>Kopieren</b> tippen und zurückkommen.</div>
    <button class="btn primary block" data-act="gearPaste">Aus Zwischenablage einfügen</button><textarea id="gearIn" placeholder="oder hier lange tippen → Einfügen"></textarea></div>
   <button class="btn ghost block" data-act="gearBack">Zurück</button>`}
 else body=gearForm();
 openSheet(`${sheetHd(ex?"Foto & Gewichtsstufen":G.text?"Übung beschreiben":"Übung per Foto anlegen")}<div class="stack">${body}</div>`,SH);
}
const GEAR_KINDS=[["m","Maschine mit Steckgewicht"],["c","Kabelzug"],["db","Kurzhanteln"],["bb","Langhantel / Scheiben"],["kb","Kettlebell"],["bw","Körpergewicht"]];
/* Texte der Gewichts-Karte je nach Geräteart; null = keine Gewichte */
function weightCopy(kind,ex){const step=fmt(PL.stepFor(Object.assign({},ex||{},{kind}))||2.5,1);
 if(kind==="bw")return null;
 if(kind==="db"||kind==="kb")return{title:"Verfügbare Hanteln (optional)",label:"Gewichte je Hantel in kg",ph:"z. B. 2 4 6 8 10 12 12,5 15 17,5 20 …",addons:false,
  empty:`Leer lassen ist in Ordnung: Die App rechnet dann in ${step}-kg-Schritten je Hantel. Ein Foto vom Hantelregal ist nicht nötig.`};
 if(kind==="bb")return{title:"Gewichtsschritte (optional)",label:"Mögliche Gesamtgewichte in kg",ph:"leer lassen: feste Schritte",addons:false,
  empty:`Leer lassen ist in Ordnung: Die App rechnet dann in ${step}-kg-Schritten.`};
 return{title:"Gewichtsstufen (optional)",label:"Alle Stufen in kg",ph:"z. B. 5 10 15 20 … (leer lassen: feste Schritte)",addons:true,
  empty:`Ohne Stufen rechnet die App in festen ${step}-kg-Schritten. Du kannst sie jederzeit in der Anleitung nachtragen.`}}
function gearForm(){const G=SH.gear,R=G.res||{},ex=G.attach&&EXMAP[G.attach],w=R.weights||{steps:[],addons:[],unit:"kg"};
 const stackTxt=G.stackTxt!=null?G.stackTxt:(w.steps.length?PL.stackFrom(w.steps,[],w.unit).map(v=>inNum(v)).join("  "):(ex&&(M.stacks||{})[ex.id]||[]).map(v=>inNum(v)).join("  "));
 const addTxt=G.addTxt!=null?G.addTxt:(w.addons||[]).map(v=>inNum(w.unit==="lbs"?Math.round(v*0.4536*10)/10:v)).join(" ");
 const match=R.matches&&EXMAP[R.matches];const mode=G.mode||(ex?"attach":"new");
 const days=M.plan&&M.plan.days||[];const di=G.day!=null?G.day:(()=>{if(!match)return-1;const i=days.findIndex(d=>d.items.some(it=>it.ex===match.id));return i})();
 const imgs=G.imgs.filter(Boolean);
 const kindNow=mode==="new"?(G.k||R.kind||"m"):((mode==="match"?match:ex)||{}).kind||"m",W=weightCopy(kindNow,ex||match);
 return`${imgs.length?`<div class="row gearthumbs">${imgs.map(im=>`<img src="${im.prev}" alt="">`).join("")}</div>`:""}
 ${G.info?`<div class="small muted">Deine Angaben: „${esc(G.info)}“</div>`:""}${R.notes?`<div class="hint">${esc(R.notes)}</div>`:""}${R.device?`<div class="small">Erkannt: <b>${esc(R.device)}</b>${R.conf?` <span class="tag ${R.conf==="niedrig"?"warn":""}">${R.conf==="hoch"?"sicher":R.conf==="niedrig"?"unsicher":"geschätzt"}</span>`:""}</div>`:""}
 ${!ex&&match?`<div class="card stack"><div class="small">Das passt zur vorhandenen Übung <b>${esc(match.n)}</b>.</div>
  <div class="seg"><button class="${mode==="new"?"on":""}" data-act="gearMode" data-v="new">Eigene Übung</button><button class="${mode==="match"?"on":""}" data-act="gearMode" data-v="match">Bei „${esc(match.n)}“ hinterlegen</button></div>
  <div class="small muted">${mode==="match"?"Foto und Gewichtsstufen kommen zu dieser Übung; Verlauf und Anleitung bleiben.":"Neue Übung mit deinem Foto, eigener Anleitung und eigenem Verlauf."}</div></div>`:""}
 ${mode==="new"?`<label class="f">Name<input id="gN" value="${esc(G.n!=null?G.n:R.name||"")}" placeholder="z. B. Latzug gym80"></label>
  <div class="row"><label class="f grow">Hauptmuskel<select id="gM">${PL.MUSCLES.map(m=>`<option value="${m}" ${(G.m||R.muscle||"back")===m?"selected":""}>${PL.MUSN[m]}</option>`).join("")}</select></label>
   <label class="f" style="width:7em">Wdh.<input id="gR" inputmode="numeric" value="${esc(G.r!=null?G.r:`${R.repMin||8}–${R.repMax||12}`)}"></label></div>
  <label class="f">Art<select id="gK">${GEAR_KINDS.map(([k,l])=>`<option value="${k}" ${kindNow===k?"selected":""}>${l}</option>`).join("")}</select></label>
  <label class="f">Gerät / Modell<input id="gD" value="${esc(G.d!=null?G.d:R.device||"")}" placeholder="z. B. gym80 3020"></label>
  <label class="f">Einstellung am Gerät<textarea id="gS" rows="2">${esc(G.s!=null?G.s:R.setup||"")}</textarea></label>
  <label class="f">Ausführung (ein Schritt pro Zeile)<textarea id="gH" rows="4">${esc(G.h!=null?G.h:(R.steps||[]).join("\n"))}</textarea></label>
  <label class="f">Häufige Fehler (einer pro Zeile)<textarea id="gF" rows="2">${esc(G.f!=null?G.f:(R.mistakes||[]).join("\n"))}</textarea></label>`:""}
 ${W?`<div class="card stack"><div class="lbl acc">${W.title}</div>
  ${G.imgs[1]&&w.visible===false&&R.name?`<div class="status">Die Zahlen auf dem Gewichtsblock waren nicht lesbar. Trag sie ein, fotografiere den Block näher oder lass das Feld leer.</div>`:""}
  ${w.unit==="lbs"&&w.steps.length?`<div class="small muted">Der Block ist in Pfund beschriftet; umgerechnet in kg.</div>`:""}
  <label class="f">${W.label}<textarea id="gW" rows="2" placeholder="${W.ph}">${esc(stackTxt)}</textarea></label>
  ${W.addons?`<label class="f">Zusatzgewicht (optional, z. B. 2,5)<input id="gA" inputmode="decimal" autocomplete="off" value="${esc(addTxt)}" placeholder="–"></label>`:""}
  <div class="small muted">${W.empty}</div>
  ${w.note?`<div class="small muted">${esc(w.note)}</div>`:""}</div>`:""}
 ${G.train?`<div class="card stack"><div class="lbl acc">Ins laufende Training</div><div class="small">${G.train.rep!=null&&!M.active.exercises[G.train.rep].sets.some(x=>x.done)?`Ersetzt heute <b>${esc((EXMAP[M.active.exercises[G.train.rep].ex]||{}).n||"")}</b>.`:G.train.rep!=null?`Kommt direkt nach <b>${esc((EXMAP[M.active.exercises[G.train.rep].ex]||{}).n||"")}</b> (dort sind schon Sätze erledigt).`:(()=>{const c=currentWEx(M.active);return c<0?"Kommt ans Ende des heutigen Trainings.":`Kommt direkt nach <b>${esc((EXMAP[M.active.exercises[c].ex]||{}).n||"")}</b> (dort trainierst du gerade).`})()} Du kannst sofort loslegen.</div></div>`:""}
 ${mode!=="attach"&&days.length?`<div class="card stack"><div class="lbl acc">${G.train?"Auch im Trainingsplan speichern?":"In den Trainingsplan"}</div>
  <select id="gDay"><option value="-1">${G.train?"Nein, nur heute":"Nur speichern (Übungsbibliothek)"}</option>${days.map((d,i)=>`<option value="${i}" ${i===di?"selected":""}>${esc(d.name)}</option>`).join("")}</select>
  ${di>=0&&days[di]?`<select id="gRep"><option value="-1">zusätzlich</option>${days[di].items.map((it,k)=>`<option value="${k}" ${(G.rep!=null?G.rep===k:match&&it.ex===match.id)?"selected":""}>statt ${esc((EXMAP[it.ex]||{}).n||it.ex)}</option>`).join("")}</select>`:""}
  <div class="small muted">Gespeichert bleibt die Übung dauerhaft und kommt im nächsten Training dieses Tages automatisch dran.</div></div>`:""}
 <button class="btn primary block" data-act="gearSave">Speichern</button><div id="gearStat"></div>`}
function gearGoBtns(cfg,ok){if(!ok)return`<div class="small muted">Sobald du etwas beschrieben hast, kannst du die Übung erstellen lassen.</div>`;
 return`${cfg&&cfg.key?`<button class="btn primary block" data-act="gearAi">Mit ${esc(AI.PROVIDERS[cfg.provider].name)} erstellen</button>`:""}<button class="btn ${cfg&&cfg.key?"ghost":"primary"} block" data-act="gearBridge">Mit ChatGPT- oder Gemini-App erstellen</button>`}
/* Diktieren ins Beschreibungsfeld: Tippen startet, erneutes Tippen oder 6 s Stille beendet */
let GDICT=null;
function gearDict(){const ta=$("#gInfo"),btn=$("#gDictBtn");if(!ta)return;
 if(GDICT){gearDictStop();return}
 if(!SR){ta.focus();toast("Tippe ins Feld und nutze das Mikrofon deiner Tastatur.");return}
 const r=new SR();r.lang="de-DE";r.continuous=true;r.interimResults=true;const base=ta.value.trim();GDICT={r,base,timer:null};
 const arm=()=>{clearTimeout(GDICT.timer);GDICT.timer=setTimeout(gearDictStop,6000)};
 r.onresult=e=>{if(!GDICT||GDICT.r!==r)return;let tmp="";for(let i=0;i<e.results.length;i++)if(!e.results[i].isFinal)tmp+=" "+e.results[i][0].transcript;
  const t=[GDICT.base,joinResults(e.results),tmp.trim()].filter(Boolean).join(" ").replace(/\s+/g," ");const a=$("#gInfo");if(a){a.value=t;if(SH&&SH.gear)SH.gear.info=t;gearGoRefresh()}arm()};
 r.onerror=e=>{if(e.error==="not-allowed")toast("Mikrofon nicht erlaubt. Erlaube den Zugriff in den Browser-Einstellungen.");else if(e.error==="network")toast("Für die Spracherkennung braucht der Browser Internet.")};
 r.onend=()=>{if(GDICT&&GDICT.r===r)gearDictStop()};
 try{r.start()}catch(e){GDICT=null;ta.focus();return}
 if(btn){btn.classList.add("on");btn.innerHTML="■ Stopp – ich höre zu …"}arm()}
function gearDictStop(){const d=GDICT;GDICT=null;if(!d)return;clearTimeout(d.timer);try{d.r.onend=null;d.r.stop()}catch(e){}
 const btn=$("#gDictBtn");if(btn){btn.classList.remove("on");btn.innerHTML=`${typeof micIcon==="function"?micIcon(18):"🎤"} Diktieren`}}
function gearGoRefresh(){const G=SH&&SH.gear,el=$("#gearGo");if(!G||!el)return;const ok=(G.info||"").trim().length>=3||!!G.imgs[0];if(el.dataset.ok!==String(ok)){el.dataset.ok=String(ok);el.innerHTML=gearGoBtns(aiCfg(),ok)}}
/* Formularwerte vor einem Neuzeichnen sichern */
function gearKeep(){const G=SH&&SH.gear;if(!G)return;const v=id=>{const e=$("#"+id);return e?e.value:null};
 [["info","gInfo"],["k","gK"],["n","gN"],["m","gM"],["r","gR"],["d","gD"],["s","gS"],["h","gH"],["f","gF"],["stackTxt","gW"],["addTxt","gA"]].forEach(([k,id])=>{const x=v(id);if(x!=null)G[k]=x});
 const d=v("gDay");if(d!=null)G.day=+d;const r=v("gRep");if(r!=null)G.rep=+r}
async function gearPick(file,i){const G=SH&&SH.gear;if(!G||!file)return;
 try{const big=await downscale(file,1600),ai=await downscale(file,1024),sm=await downscale(file,220);
  const blob=await new Promise(r=>big.toBlob(r,"image/jpeg",.82));
  G.imgs[i]={blob,file:new File([blob],i?"gewichtsblock.jpg":"geraet.jpg",{type:"image/jpeg"}),b64:ai.toDataURL("image/jpeg",.8).split(",")[1],prev:sm.toDataURL("image/jpeg",.72)};
  gearRender()}catch(e){toast(photoErr(e))}}
async function gearAi(){const G=SH.gear,cfg=aiCfg();if(!cfg||!cfg.key)return;const imgs=G.imgs.filter(Boolean).map(x=>x.b64);const run=SH.aiRun=uid();
 const st=$("#gearStat");if(st)st.innerHTML=`<div class="status">Analysiere mit ${esc(AI.PROVIDERS[cfg.provider].name)} … meist 5–15 Sekunden.</div>`;
 try{const r=await AI.analyzeMachine(cfg,imgs,Object.assign(gearLists(G.info),{textOnly:!imgs.length}));if(!SH||SH.aiRun!==run)return;G.res=r;G.step="form";gearRender()}
 catch(e){if(!SH||SH.aiRun!==run)return;const s=$("#gearStat");if(s)s.innerHTML=`<div class="status err">${esc(e.message||"Analyse fehlgeschlagen.")}</div>`}}
function gearParse(text){const G=SH&&SH.gear;if(!G)return false;try{G.res=AI.normalizeMachine(AI.extractJSON(text),gearLists());G.step="form";gearRender();return true}
 catch(e){toast("Kein Datenblock gefunden. Bitte den json-Block aus ChatGPT oder Gemini kopieren.");return false}}
async function gearSend(app){const G=SH.gear,txt=AI.promptChatMachine(Object.assign(gearLists(G.info),{textOnly:!G.imgs.some(Boolean)})),files=G.imgs.filter(Boolean).map(x=>x.file);
 try{navigator.clipboard&&navigator.clipboard.writeText(txt).catch(()=>{})}catch(e){}
 const st=$("#brStat");try{localStorage.setItem("et-ai-app",app)}catch(e){}
 if(files.length&&navigator.canShare&&navigator.canShare({files})){try{await navigator.share({files,text:txt,title:"Trainingsgerät analysieren"});if(st)st.innerHTML=`<div class="status">Gesendet. Wenn ${AIAPPS[app].name} geantwortet hat: Datenblock kopieren und hier bei Schritt 2 einfügen.</div>`;return}catch(e){if(e&&e.name==="AbortError")return}}
 if(st)st.innerHTML=`<div class="status">Auftrag kopiert. In ${AIAPPS[app].name} ${files.length?"die Fotos mit + anhängen, ":""}lange ins Textfeld tippen → Einfügen → senden.</div>`;openAiApp(app,txt)}
async function gearSave(){gearKeep();const G=SH.gear,R=G.res||{};const mode=G.mode||(G.attach?"attach":"new");
 const steps=(G.k||R.kind)==="bw"&&mode==="new"?[]:parseStack(G.stackTxt),adds=parseStack(G.addTxt);const stack=steps.length?PL.stackFrom(steps,adds,"kg"):null;
 let id=mode==="attach"?G.attach:mode==="match"?R.matches:null;
 if(mode==="new"){const n=(G.n||"").trim();if(!n){toast("Bitte einen Namen eintragen.");return}
  const rr=String(G.r||"").match(/(\d+)\D+(\d+)/),rmin=rr?+rr[1]:(parseInt(G.r)||R.repMin||8),rmax=rr?Math.max(+rr[2],rmin):Math.max(rmin,R.repMax||12);
  id="cx_"+uid();M.custom=M.custom||[];
  M.custom.push({id,n:n.slice(0,60),m:G.m||R.muscle||"back",s:R.muscle===(G.m||R.muscle)?R.secondary||{}:{},pat:R.pattern||"custom",kind:G.k||R.kind||"m",c:R.compound?1:0,
   rep:[rmin,rmax],device:(G.d||"").trim(),setup:(G.s||"").trim(),how:String(G.h||"").split("\n").map(x=>x.trim()).filter(Boolean),mistakes:String(G.f||"").split("\n").map(x=>x.trim()).filter(Boolean),eq:R.equipment||null,created:today()})}
 if(!id){toast("Keine Übung gewählt.");return}
 const st=$("#gearStat");if(st)st.innerHTML=`<div class="status">Speichere …</div>`;
 // Fotos sichern
 const imgs=G.imgs.filter(Boolean);
 if(imgs.length){try{const p={};p.id="ph_"+uid();await Media.put(p.id,imgs[0].blob);p.thumb=imgs[0].prev;if(imgs[1]){p.id2="ph_"+uid();await Media.put(p.id2,imgs[1].blob);p.thumb2=imgs[1].prev}
   const old=(M.photos||{})[id];M.photos=M.photos||{};M.photos[id]=p;if(old){[old.id,old.id2].filter(Boolean).forEach(x=>Media.del(x).catch(()=>{}))}}
  catch(e){toast("Foto konnte nicht gespeichert werden; die Übung wird ohne Foto gespeichert.")}}
 M.stacks=M.stacks||{};if(stack)M.stacks[id]=stack;
 applyCustom();
 // In den Plan
 const ex=EXMAP[id];
 if(mode!=="attach"&&M.plan&&G.day>=0&&M.plan.days[G.day]){const day=M.plan.days[G.day];const c=(M.custom||[]).find(x=>x.id===id);
  const sc=PL.scheme(M.plan.opts||{goal:"muskel",level:"int",minutes:60},ex,false,false);if(c&&c.rep){sc.repMin=c.rep[0];sc.repMax=c.rep[1]}
  const item={ex:id,m:ex.m,sets:3,...sc};
  if(G.rep>=0&&day.items[G.rep]){const old=day.items[G.rep];day.items[G.rep]=Object.assign({},old,{ex:id,m:ex.m},c&&c.rep?{repMin:c.rep[0],repMax:c.rep[1]}:{});delete day.items[G.rep].orig;delete day.items[G.rep].missing}
  else if(!day.items.some(it=>it.ex===id))day.items.push(item);
  (M.plan.log=M.plan.log||[]).unshift({d:today(),t:`${ex.n} per Foto ${G.rep>=0?"eingesetzt":"hinzugefügt"} (${day.name})`})}
 if(G.train&&M.active&&mode!=="attach"){const A=M.active;let at=gearToWorkout(A,id,G);
  persist("main");closeSheet();render();
  toast(`${ex.n} ist im Training${G.day>=0&&M.plan&&M.plan.days[G.day]?` und dauerhaft in „${M.plan.days[G.day].name}“`:" (nur heute)"}${stack?` · ${stack.length} Stufen`:""}`);
  scrollToWEx(at);return}
 persist("main");closeSheet();render();
 toast(`${ex.n}: ${mode==="new"?"als eigene Übung gespeichert":"Foto"+(stack?" und Gewichtsstufen":"")+" gespeichert"}${stack?` · ${stack.length} Stufen`:""}`);
 setTimeout(()=>exInfoSheet(id),250)}
/* Fotografierte Übung ins laufende Training übernehmen; gibt die Position zurück */
function gearToWorkout(A,id,G){const ri=G.train.rep,P=M.plan;
 const item=G.day>=0&&P&&P.days[G.day]?P.days[G.day].items.find(it=>it.ex===id):null;
 const have=A.exercises.findIndex(e=>e.ex===id&&e.sets.some(x=>!x.done));if(have>=0)return have;
 const cur=ri!=null?A.exercises[ri]:null,entry=newExEntry(id,item||(cur&&cur.target)||null);
 // nicht dauerhaft in den Plan-Tag dieses Trainings → „nur heute“ (zählt nicht für die nächste gleiche Einheit)
 if(!(G.day>=0&&G.day===A.planDay)){entry.onlyToday=true;if(cur&&!cur.sets.some(x=>x.done))entry.orig=cur.onlyToday?cur.orig:cur.ex}
 if(cur&&!cur.sets.some(x=>x.done)){A.exercises[ri]=Object.assign(entry,cur.ss?{ss:cur.ss}:{});return ri}
 if(cur){entry.added=true;A.exercises.splice(ri+1,0,entry);return ri+1}
 return insertWEx(A,entry)}
/* Eigene Übung entfernen: aus Bibliothek und Plan; Verlauf bleibt lesbar (Übung wird nur ausgeblendet) */
function customHide(id){const c=(M.custom||[]).find(x=>x.id===id);if(!c)return;c.hidden=true;
 if(M.plan)M.plan.days.forEach(d=>{d.items=d.items.filter(it=>it.ex!==id)});applyCustom();persist("main");closeSheet();render();toast(`${c.n} entfernt`)}
