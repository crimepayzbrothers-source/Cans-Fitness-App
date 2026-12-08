/* Cans Fitness App – Trainingsplanung
   Reine Logik ohne Oberfläche: Übungsdatenbank, Planerstellung, Progression, Anpassung.
   Läuft im Browser (window.Planner) und in Node (module.exports) für Tests. */
(function (root) {
"use strict";

/* ---------- Muskeln ---------- */
const MUSCLES = ["quads","hams","chest","back","front","glutes","side","rear","triceps","biceps","calves","abs"];
const MUSN = {chest:"Brust",back:"Rücken",quads:"Quadrizeps",hams:"Beinbeuger",glutes:"Po",front:"Vordere Schulter",side:"Seitliche Schulter",rear:"Hintere Schulter",triceps:"Trizeps",biceps:"Bizeps",calves:"Waden",abs:"Bauch",adductors:"Adduktoren",traps:"Nacken (Trapez)",forearms:"Unterarme",tibialis:"Schienbeinmuskel",lowback:"Unterer Rücken",cardio:"Ausdauer & Kondition"};
const TIER = {quads:3,hams:3,chest:3,back:3,glutes:2,front:2,side:2,rear:1,triceps:1,biceps:1,calves:1,abs:0,adductors:0,traps:0,forearms:0,tibialis:0,lowback:0,cardio:0};

/* Bewegungsmuster -> [Zielmuskel, Mitbelastung (zählt halb bzw. anteilig), Grundübung?] */
const PAT = {
  squat:["quads",{glutes:.5},1], hinge:["hams",{glutes:.5},1], hpush:["chest",{triceps:.5,front:.5},1],
  vpush:["front",{triceps:.5,side:.5},1], hpull:["back",{biceps:.5,rear:.5},1], vpull:["back",{biceps:.5},1],
  quadiso:["quads",{},0], hamiso:["hams",{},0], glute:["glutes",{hams:.25},0], chestiso:["chest",{front:.25},0],
  side:["side",{},0], rear:["rear",{},0], bi:["biceps",{},0], tri:["triceps",{},0], calf:["calves",{},0], core:["abs",{},0], adduct:["adductors",{},0], shrug:["traps",{},0],
  forearm:["forearms",{},0], tib:["tibialis",{},0], lowback:["lowback",{glutes:.25,hams:.25},0], cond:["cardio",{},0]
};

/* ---------- Übungen: need = UND über "+", ODER über "|"; rank = Grundpriorität (klein = bevorzugt) ----------
   o.r = eigener Wiederholungsbereich (z. B. Körpergewicht), o.c = Grundübung erzwingen, o.s = eigene Mitbelastung */
const RAW = [
 ["bb_squat","Kniebeuge (Langhantel)","squat","rack",1],["hack_squat","Hackenschmidt-Kniebeuge","squat","hack",2],["legpress","Beinpresse (45°)","squat","legpress",2],
 ["smith_squat","Kniebeuge an der Multipresse","squat","smith",4],["goblet","Goblet Squat","squat","db|kb",5],["bss","Bulgarische Split Squats","squat","db",4,{r:[8,12]}],
 ["lunge","Ausfallschritte (KH)","squat","db",6,{r:[8,12]}],["bw_squat","Kniebeuge (Körpergewicht)","squat","",9,{r:[12,25]}],
 ["rdl","Rumänisches Kreuzheben (LH)","hinge","rack",1],["deadlift","Kreuzheben","hinge","rack",3,{r:[3,6]}],["db_rdl","Rumänisches Kreuzheben (KH)","hinge","db",2],
 ["kb_swing","Kettlebell Swings","hinge","kb",6,{r:[12,20]}],["sl_rdl","Einbeiniges Kreuzheben","hinge","",9,{r:[8,15]}],
 ["bench","Bankdrücken","hpush","rack+bench",1],["db_bench","Kurzhantel-Bankdrücken","hpush","db+bench|incline",2],["incline_db","Schrägbankdrücken (KH)","hpush","db+incline",2],
 ["chest_press","Brustpresse","hpush","chestpress",2],["incline_bb","Schrägbankdrücken (LH)","hpush","rack+incline",4],["smith_bench","Bankdrücken an der Multipresse","hpush","smith+bench|incline",5],
 ["dips","Dips","hpush","dip|vkr",6,{r:[6,12]}],["pushup","Liegestütze","hpush","",9,{r:[8,20]}],
 ["db_ohp","Kurzhantel-Schulterdrücken","vpush","db",1],["ohp","Schulterdrücken stehend (LH)","vpush","rack",2],["machine_sp","Schulterpresse (Maschine)","vpush","shoulderpress",2],
 ["smith_ohp","Schulterdrücken an der Multipresse","vpush","smith",4],["pike","Pike Push-ups","vpush","",9,{r:[6,12]}],
 ["cable_row","Rudern am Kabel sitzend","hpull","cablerow",1],["chest_row","Brustgestütztes KH-Rudern","hpull","db+incline",2],["tbar","T-Bar-Rudern","hpull","tbarm",2],
 ["bb_row","Langhantelrudern","hpull","rack",3],["db_row","Einarmiges Kurzhantelrudern","hpull","db+bench|incline",3],["inv_row","Rudern im Hang (Smith/Rack)","hpull","smith|rack",7,{r:[8,15]}],["table_row","Tischrudern (Körpergewicht)","hpull","",9,{r:[8,15]}],
 ["latpull","Latziehen","vpull","latpull",1],["pullup","Klimmzüge","vpull","pullup|vkr",2,{r:[5,12]}],["sa_pulldown","Straight-Arm Pulldown","vpull","cablehi",6,{c:0,s:{}}],
 ["legext","Beinstrecken","quadiso","legext",1],["sissy","Spanische Kniebeuge","quadiso","",9,{r:[10,20]}],
 ["legcurl","Beinbeuger liegend","hamiso","legcurl",1.5],["legcurl_s","Beinbeuger sitzend","hamiso","legcurl_s",0.5],["db_legcurl","Kurzhantel-Beinbeuger liegend","hamiso","db+bench",5],
 ["hipthrust_m","Hip Thrust (Maschine)","glute","hipthrust",1],["bb_hipthrust","Hip Thrust (Langhantel)","glute","rack+bench",2],["abduct","Abduktoren-Maschine","glute","abduct|abductm",3,{s:{}}],
 ["glute_bridge","Glute Bridge","glute","",9,{r:[12,20]}],
 ["pecdeck","Butterfly","chestiso","pecdeck",1],["cable_fly","Kabel-Flys","chestiso","cable",2],["db_fly","Kurzhantel-Flys","chestiso","db+bench|incline",3],
 ["lat_raise","Seitheben (KH)","side","db",1],["cable_lat","Seitheben am Kabel","side","cablelo",1],
 ["reverse_fly","Reverse Butterfly","rear","pecdeck|revfly",1],["face_pull","Face Pulls","rear","cablehi",2],["db_rear","Vorgebeugtes Seitheben","rear","db",3],
 ["ez_curl","SZ-Curls","bi","ez",1],["cable_curl","Kabel-Curls","bi","cablelo",2],["db_curl","Kurzhantel-Curls","bi","db",2],["hammer","Hammer Curls","bi","db",3],
 ["pushdown","Trizepsdrücken am Kabel","tri","cablehi",1],["oh_db","Überkopf-Trizepsdrücken (KH)","tri","db",2],["skull","SZ-Stirndrücken","tri","ez+bench|incline",2],
 ["close_bench","Enges Bankdrücken","tri","rack+bench",4,{c:1,s:{chest:.5},r:[6,10]}],["diamond","Enge Liegestütze","tri","",9,{r:[8,15]}],
 ["pendulum","Pendel-Kniebeuge","squat","pendulum",2],["backext","Rückenstrecker (Hyperextension)","hinge","backext",4,{r:[10,15]}],
 ["incline_mp","Schrägbank-Brustpresse (Maschine)","hpush","inclinechest",2],["smith_incline","Schrägbankdrücken an der Multipresse","hpush","smith+incline",5],["dip_assist","Dips mit Unterstützung","hpush","assist",6,{r:[8,12]}],
 ["pullup_assist","Klimmzüge mit Unterstützung","vpull","assist",2,{r:[6,12]}],["latpull_close","Latziehen eng (V-Griff)","vpull","latpull",2],["pullover_m","Pullover-Maschine","vpull","pulloverm",3,{c:0,s:{}}],
 ["row_m","Rudermaschine (brustgestützt)","hpull","rowmachine",1.5],["cable_row1","Einarmiges Rudern am Kabel","hpull","cablelo",4],
 ["glute_kb_m","Glute-Kickback-Maschine","glute","glutem",2],["cable_kickback","Kickbacks am Kabel","glute","cablelo",4,{r:[10,15]}],["hipthrust_smith","Hip Thrust an der Multipresse","glute","smith+bench",3],
 ["adduct_m","Adduktoren-Maschine","adduct","abduct|adductm",3,{r:[10,15]}],
 ["lat_raise_m","Seitheben-Maschine","side","lateralm",0.5],
 ["preacher_m","Bizepsmaschine (Scott)","bi","preacher",1],["ez_preacher","SZ-Scottcurls","bi","ez+preacher",2],["bayesian","Bayesian Curls (Kabel)","bi","cablelo",2.5],
 ["cable_oh_tri","Überkopf-Trizepsdrücken am Kabel","tri","cablehi",0.5],["tri_m","Trizepsmaschine","tri","trimach",1.5],["dip_m","Dip-Maschine (sitzend)","tri","dipmach|trimach",2,{c:1,s:{chest:.5,front:.25},r:[8,12]}],
 ["calf_seated","Wadenheben sitzend","calf","calfseated",2],
 ["ab_m","Bauchmaschine (Crunch)","core","absmach",1],["torso_m","Rotationsmaschine","core","torso",4],
 ["calf_m","Wadenheben (Maschine)","calf","calf",1],["calf_lp","Wadendrücken an der Beinpresse","calf","legpress|legpress_s|legpress_lying",2],["calf_db","Wadenheben mit Kurzhantel","calf","db",3],["calf_bw","Wadenheben (Körpergewicht)","calf","",9,{r:[12,25]}],
 /* Geräte-Erweiterung (Oktober 2026) */
 ["legpress_s","Beinpresse sitzend (horizontal)","squat","legpress_s",2.5],["legpress_l","Liegende Beinpresse","squat","legpress_lying",2.5],["legpress_1","Einbeinige Beinpresse (dual)","squat","legpress_dual",3,{r:[8,12]}],
 ["belt_squat","Belt Squat","squat","beltsquat",2],["v_squat","V-Squat (Maschine)","squat","vsquat",2],["sissy_m","Sissy Squat (Vorrichtung)","quadiso","sissym",2,{r:[8,15]}],
 ["dl_machine","Kreuzheben an der Maschine","hinge","deadliftm",3,{r:[6,10]}],["backext_m","Rückenstrecker-Maschine (sitzend)","lowback","backextm",1,{r:[10,15]}],
 ["legcurl_st","Beinbeuger stehend (einbeinig)","hamiso","legcurl_st",1.5],["calf_press_s","Wadenpresse sitzend (Maschine)","calf","calfpress",1.5],
 ["chest_lying","Liegende Brustpresse (Maschine)","hpush","chestlying",2],["decline_mp","Negativ-Brustpresse (Maschine)","hpush","declinechest",3],["pecdeck_bent","Butterfly mit gebeugten Armen","chestiso","pecbent",1.5],
 ["lm_press","Landmine Press","vpush","landmine",4,{s:{triceps:.5,chest:.25}}],["lat_raise_m2","Seitheben-Maschine (gestreckte Arme)","side","lateralm2",0.8],
 ["latm_pull","Latzug-Maschine (frei geführt)","vpull","latm",1.5],["high_row","High Row (Maschine)","vpull","highrow",2,{s:{biceps:.5,rear:.25}}],["low_row","Low Row (Maschine)","hpull","lowrow",1.5],["lm_row","Landmine-Rudern","hpull","landmine",3],
 ["shrug_m","Shrugs an der Maschine","shrug","shrugm",1,{r:[10,15]}],["shrug_db","Kurzhantel-Shrugs","shrug","db",2,{r:[10,15]}],
 ["vkr_raise","Beinheben im Stütz (Beinhebestation)","core","vkr",2,{r:[8,15]}],["ab_lying","Bauchpresse liegend (Maschine)","core","abslying",1.5],
 /* Erweiterung gym80-/Studio-Geräte (Oktober 2026) */
 ["forearm_m","Unterarmmaschine","forearm","forearmm",1,{r:[12,20]}],["wrist_curl","Unterarm-Curls (KH)","forearm","db",2,{r:[12,20]}],
 ["tib_m","Tibialis-Maschine (sitzend)","tib","tibm",1,{r:[12,20]}],
 ["neckpress_m","Nackendrücken (Maschine)","vpush","neckpress",5],["viking","Viking Press","vpush","viking",3,{s:{triceps:.5,side:.25}}],
 ["inv_legcurl","Inverse Leg Curl (Maschine)","hamiso","invlegcurl",2.5,{r:[6,12]}],["ghr","Glute-Ham-Raise","hamiso","ghd",3,{r:[5,10],s:{glutes:.25}}],["ghd_ext","Rückenstrecken am Glute-Ham-Developer","lowback","ghd",2,{r:[10,15]}],
 ["rev_hyper","Reverse Hyperextension","glute","revhyper",4,{r:[10,15],s:{hams:.25}}],["abduct_st","Abduktion stehend (Maschine)","glute","abductst",3.5,{s:{},r:[10,15]}],
 ["biceps_oh","Bizepscurl über Kopf (Maschine)","bi","bicepsoh",2.5],["triceps_oh_m","Trizepsdrücken über Kopf (Maschine)","tri","tricepsoh",1.2],
 ["inner_chest","Inner Chest Press (Maschine)","hpush","innerchest",3,{s:{triceps:.25,front:.25}}],["donkey_calf","Donkey-Wadenheben (Maschine)","calf","donkeycalf",1.2],
 ["lev_squat","Leverage Squat (Maschine)","squat","levsquat",2],["legpress_v","Vertikale Beinpresse","squat","legpressv",3],["bentrow_m","Vorgebeugtes Rudern (Maschine)","hpull","bentrowm",2.5],
 ["decline_bb","Negativ-Bankdrücken (LH)","hpush","declinebench",4],["decline_crunch","Negativ-Crunches (Bauchbank)","core","absbench",3,{r:[10,20]}],
 ["ring_row","Ring-Rudern","hpull","rings",7,{r:[8,15]}],["ring_dip","Ring-Dips","hpush","rings",8,{r:[5,10]}],["trx_row","Rudern am Schlingentrainer","hpull","trx",7,{r:[8,15]}],["trx_pushup","Liegestütze am Schlingentrainer","hpush","trx",8,{r:[8,15]}],
 ["wallbar_raise","Beinheben an der Sprossenwand","core","wallbars",2.5,{r:[8,15]}],["ab_rollout","Ab-Rollouts","core","abroller",3,{r:[6,12]}],["band_pullapart","Band Pull-Aparts","rear","bands",5,{r:[15,25]}],
 ["stepup","Step-ups (KH)","squat","db+plyobox|db+bench",6.5,{r:[8,12]}],["sandbag_squat","Sandbag-Kniebeuge","squat","sandbag",7,{r:[8,12]}],["mb_slam","Medizinball-Slams","cond","medball",5,{r:[8,15],kind:"cardio"}],
 ["wall_ball","Wall Balls","cond","medball",5,{r:[10,20],kind:"cardio"}],["box_jump","Box Jumps","cond","plyobox",5,{r:[5,10],kind:"cardio"}],["battle_rope","Battle Ropes","cond","battlerope",5,{r:[1,3],kind:"cardio"}],
 ["treadmill","Laufband","cond","treadmill",5,{r:[10,30],kind:"cardio"}],["crosstrainer","Crosstrainer","cond","crosstrainer",5,{r:[10,30],kind:"cardio"}],["rower_c","Rudergerät (Ausdauer)","cond","rower",5,{r:[5,20],kind:"cardio"}],
 ["stairclimber","Stair Climber","cond","stair",5,{r:[5,20],kind:"cardio"}],["bike","Ergometer / Indoor-Bike","cond","bike",5,{r:[10,30],kind:"cardio"}],
 ["cable_crunch","Kabel-Crunches","core","cablehi",1],["hlr","Beinheben hängend","core","pullup|vkr",2,{r:[8,15]}],["crunch","Crunches","core","",6,{r:[12,20]}],["deadbug","Dead Bugs","core","",7,{r:[8,15]}]
];
function kindOf(need) {
  const t = (need || "").split("+")[0].split("|")[0];
  if (!t) return "bw";
  if (t === "rack" || t === "ez" || t === "landmine") return "bb";
  if (t === "db") return "db";
  if (t === "kb") return "kb";
  if (t === "pullup" || t === "dip") return "bw";
  if (t.startsWith("cable") || t === "latpull") return "c";
  return "m";
}
const EX = RAW.map(([id, n, pat, need, rank, o]) => {
  o = o || {};
  const p = PAT[pat];
  return { id, n, pat, need, rank, m: p[0], s: o.s || p[1], c: o.c != null ? o.c : p[2], kind: o.kind || kindOf(need), r: o.r || null };
});
const EXMAP = Object.fromEntries(EX.map(e => [e.id, e]));

/* Beschwerden -> Übungen, die dann nicht vorgeschlagen werden */
const INJ = {
  schulter:["neckpress_m","viking","ring_dip","decline_bb","dip_assist","dip_m","ohp","db_ohp","smith_ohp","machine_sp","pike","dips","bench","incline_bb","smith_bench","skull","close_bench","db_fly","hlr"],
  ellbogen:["skull","oh_db","close_bench","diamond","dips","ez_curl","pullup"],
  handgelenk:["ab_rollout","forearm_m","wrist_curl","trx_pushup","pushup","diamond","pike","ez_curl","bench","close_bench","kb_swing"],
  ruecken:["ghd_ext","rev_hyper","bentrow_m","dl_machine","lm_row","backext_m","backext","deadlift","rdl","bb_row","bb_squat","ohp","kb_swing","tbar","sl_rdl","smith_squat"],
  knie:["lev_squat","legpress_v","box_jump","stepup","sandbag_squat","wall_ball","v_squat","sissy_m","pendulum","bb_squat","smith_squat","hack_squat","bss","lunge","sissy","bw_squat","goblet"],
  huefte:["deadlift","bss","lunge","kb_swing","bb_squat","sl_rdl"]
};
const INJN = {schulter:"Schulter",ellbogen:"Ellbogen",handgelenk:"Handgelenk",ruecken:"Unterer Rücken",knie:"Knie",huefte:"Hüfte"};
/* Einsteiger: technisch anspruchsvolle oder schwer dosierbare Übungen weniger bevorzugen */
const BEGIN_PEN = {dl_machine:1,lm_press:1,deadlift:4,bb_row:2,pullup:2,dips:2,ohp:1,bss:1,sissy:3,hlr:2,skull:1,bb_squat:1,kb_swing:2,tbar:1,close_bench:2,bb_hipthrust:1};
const STRENGTH_BIAS = {bb_squat:-3,bench:-3,deadlift:-3,ohp:-2,bb_row:-1,rdl:-1,pullup:-1,close_bench:-1};

/* Ein Gerät kann ein anderes ersetzen: ein voller Kabelzug kann oben und unten, ein doppelter oder verstellbarer Kabelzug ist ein voller Kabelzug */
const IMPLIED = {cable:["cable2","cableadj"], cablehi:["cable","cable2","cableadj"], cablelo:["cable","cable2","cableadj"]};
function hasEq(x, set) { return set.has(x) || (IMPLIED[x] || []).some(k => set.has(k)); }
function hasNeed(need, set) { if (!need) return true; return need.split("+").every(p => p.split("|").some(x => hasEq(x, set))); }
const LVL = {beg:0,int:1,adv:2};

/* ---------- Ziele und Wochenvolumen (harte Sätze pro Muskel und Woche, Mitbelastung halb gezählt) ---------- */
const GOALS = {muskel:"Muskelaufbau",kraft:"Kraftaufbau",fett:"Fettabbau",fit:"Allgemeine Fitness"};
const LEVELS = {beg:"Einsteiger",int:"Fortgeschritten",adv:"Erfahren"};
const TBASE = {chest:[8,12,15],back:[8,12,16],quads:[8,12,15],hams:[6,9,12],glutes:[4,6,8],front:[0,2,4],side:[6,10,14],rear:[4,6,8],triceps:[5,8,10],biceps:[5,8,10],calves:[4,8,10],abs:[4,6,8]};
const MIN_DIRECT = {biceps:[2,3,4],triceps:[2,3,4]};
const GOAL_F = {muskel:1,kraft:.8,fett:.85,fit:.6};
function weeklyTargets(o) {
  const li = LVL[o.level] ?? 1, gf = GOAL_F[o.goal] ?? 1, prio = new Set(o.prio || []);
  const t = {};
  for (const m of MUSCLES) {
    let v = Math.round(TBASE[m][li] * gf);
    if (prio.has(m)) v = Math.max(v + 3, Math.round(v * 1.35));
    t[m] = v;
  }
  if (o.goal === "kraft") t.front = Math.max(t.front, 4);
  return t;
}

/* ---------- Splits ---------- */
const DAYTYPE = {
  FB:["quads","hams","chest","back","front","glutes","side","rear","triceps","biceps","calves","abs"],
  U:["chest","back","front","side","rear","triceps","biceps"],
  UA:["chest","back","front","side","rear","triceps","biceps","abs"],
  L:["quads","hams","glutes","calves","abs"],
  PU:["chest","front","side","triceps"],
  PL:["back","rear","biceps","abs"],
  LG:["quads","hams","glutes","calves","abs"]
};
const SPLITS = {
  FB2:{n:"Ganzkörper",days:[["Ganzkörper A","FB"],["Ganzkörper B","FB"]]},
  FB3:{n:"Ganzkörper",days:[["Ganzkörper A","FB"],["Ganzkörper B","FB"],["Ganzkörper C","FB"]]},
  FB4:{n:"Ganzkörper",days:[["Ganzkörper A","FB"],["Ganzkörper B","FB"],["Ganzkörper C","FB"],["Ganzkörper D","FB"]]},
  FB5:{n:"Ganzkörper",days:[["Ganzkörper A","FB"],["Ganzkörper B","FB"],["Ganzkörper C","FB"],["Ganzkörper D","FB"],["Ganzkörper E","FB"]]},
  ULF:{n:"Ober/Unter/Ganzkörper",days:[["Oberkörper","U"],["Unterkörper","L"],["Ganzkörper","FB"]]},
  UL4:{n:"Oberkörper/Unterkörper",days:[["Oberkörper A","U"],["Unterkörper A","L"],["Oberkörper B","U"],["Unterkörper B","L"]]},
  ULULF:{n:"Ober/Unter + Ganzkörper",days:[["Oberkörper A","U"],["Unterkörper A","L"],["Oberkörper B","U"],["Unterkörper B","L"],["Ganzkörper","FB"]]},
  ULPPL:{n:"Ober/Unter + Push/Pull/Beine",days:[["Oberkörper","U"],["Unterkörper","L"],["Push","PU"],["Pull","PL"],["Beine","LG"]]},
  PPL2:{n:"Push/Pull/Beine",days:[["Push A","PU"],["Pull A","PL"],["Beine A","LG"],["Push B","PU"],["Pull B","PL"],["Beine B","LG"]]},
  UP2:{n:"Oberkörper 2×",days:[["Oberkörper A","UA"],["Oberkörper B","UA"]]},
  UP3:{n:"Oberkörper 3×",days:[["Oberkörper A","UA"],["Oberkörper B","UA"],["Oberkörper C","UA"]]},
  PPU3:{n:"Push/Pull/Oberkörper",days:[["Push","PU"],["Pull","PL"],["Oberkörper","UA"]]},
  UP4:{n:"Push/Pull 2×",days:[["Push A","PU"],["Pull A","PL"],["Push B","PU"],["Pull B","PL"]]},
  UPU4:{n:"Oberkörper 4×",days:[["Oberkörper A","UA"],["Oberkörper B","UA"],["Oberkörper C","UA"],["Oberkörper D","UA"]]},
  UP5:{n:"Push/Pull + Oberkörper",days:[["Push A","PU"],["Pull A","PL"],["Oberkörper","UA"],["Push B","PU"],["Pull B","PL"]]},
  UP6:{n:"Push/Pull 3×",days:[["Push A","PU"],["Pull A","PL"],["Push B","PU"],["Pull B","PL"],["Push C","PU"],["Pull C","PL"]]},
  LO2:{n:"Beine 2×",days:[["Beine A","L"],["Beine B","L"]]},
  LO3:{n:"Beine 3×",days:[["Beine A","L"],["Beine B","L"],["Beine C","L"]]},
  LO4:{n:"Beine 4×",days:[["Beine A","L"],["Beine B","L"],["Beine C","L"],["Beine D","L"]]},
  LO5:{n:"Beine 5×",days:[["Beine A","L"],["Beine B","L"],["Beine C","L"],["Beine D","L"],["Beine E","L"]]},
  LO6:{n:"Beine 6×",days:[["Beine A","L"],["Beine B","L"],["Beine C","L"],["Beine D","L"],["Beine E","L"],["Beine F","L"]]},
  UL6:{n:"Oberkörper/Unterkörper 3×",days:[["Oberkörper A","U"],["Unterkörper A","L"],["Oberkörper B","U"],["Unterkörper B","L"],["Oberkörper C","U"],["Unterkörper C","L"]]}
};
const SPLIT_WHY = {
  FB2:"Mit 2 Tagen trifft nur Ganzkörper jeden Muskel 2× pro Woche. Zweimal pro Woche wirkt besser als einmal.",
  FB3:"3× Ganzkörper trifft jeden Muskel 3× pro Woche in kleinen Portionen. So ist jede Einheit gut erholbar, und Bewegungen werden oft geübt.",
  FB4:"4× Ganzkörper verteilt das Volumen auf viele kurze Einheiten. Das passt gut zu wenig Zeit pro Training.",
  FB5:"5× Ganzkörper mit kurzen Einheiten: jeder Muskel häufig, aber nie viele Sätze am Stück.",
  ULF:"Ober-, Unterkörper und ein Ganzkörpertag: jeder Muskel 2× pro Woche, mit mehr Platz für Volumen als bei 3× Ganzkörper.",
  UL4:"Oberkörper/Unterkörper: jeder Muskel 2× pro Woche, jede Einheit mit klarem Fokus. Die bewährteste Aufteilung für 4 Tage.",
  ULULF:"Ober/Unter zweimal plus ein Ganzkörpertag: jeder Muskel 2–3× pro Woche, ohne dass eine Einheit zu lang wird.",
  ULPPL:"Ober/Unter plus Push/Pull/Beine: jeder Muskel 2× pro Woche, mit genug Raum für hohes Volumen.",
  PPL2:"Push/Pull/Beine zweimal: jeder Muskel 2× pro Woche, viel Volumen verteilbar, kurze Erholungswege zwischen den Tagen.",
  UP2:"Ohne Beine: zweimal Oberkörper, jeder Muskel 2× pro Woche.",
  UP3:"Ohne Beine: dreimal Oberkörper, jeder Muskel bis zu 3× pro Woche in gut erholbaren Portionen.",
  PPU3:"Ohne Beine: Push, Pull und ein Oberkörpertag, jeder Muskel 2× pro Woche mit klarem Fokus je Einheit.",
  UP4:"Ohne Beine: Push und Pull je zweimal, jeder Muskel 2× pro Woche mit viel Platz für Volumen.",
  UPU4:"Ohne Beine: viermal Oberkörper mit wenigen Sätzen pro Muskel und Einheit.",
  UP5:"Ohne Beine: Push/Pull zweimal plus ein Oberkörpertag, jeder Muskel 2–3× pro Woche.",
  UP6:"Ohne Beine: Push und Pull je dreimal, jeder Muskel 3× pro Woche.",
  LO2:"Nur Beine: zwei Beintage pro Woche.",LO3:"Nur Beine: drei Beintage pro Woche.",LO4:"Nur Beine: vier Beintage pro Woche.",LO5:"Nur Beine: fünf Beintage pro Woche.",LO6:"Nur Beine: sechs Beintage pro Woche.",
  UL6:"Oberkörper/Unterkörper dreimal: jeder Muskel 3× pro Woche mit wenig Sätzen pro Einheit. Gut erholbar."
};
const LOWER = ["quads","hams","glutes","calves"], UPPER = ["chest","back","front","side","rear","triceps","biceps"];
function recommendSplit(o) {
  const n = o.days, beg = o.level === "beg", short = o.minutes <= 45;
  let id, alts = [], note = "";
  const skip = new Set(o.skip || []);
  if (LOWER.every(m => skip.has(m))) {
    const k = Math.min(6, Math.max(2, n));
    id = {2:"UP2",3:"UP3",4:"UP4",5:"UP5",6:"UP6"}[k]; alts = k === 3 ? ["PPU3"] : k === 4 ? ["UPU4"] : [];
    return {id, why: SPLIT_WHY[id], alts, note: "Beine sind ausgeschlossen. Die Tage verteilen sich nur auf den Oberkörper."};
  }
  if (UPPER.filter(m => m !== "front").every(m => skip.has(m))) {
    id = "LO" + Math.min(6, Math.max(2, n));
    return {id, why: SPLIT_WHY[id], alts: [], note: "Oberkörper ist ausgeschlossen."};
  }
  if (n <= 2) { id = "FB2"; }
  else if (n === 3) { id = "FB3"; alts = ["ULF"]; }
  else if (n === 4) { id = "UL4"; alts = ["FB4"]; }
  else if (n === 5) { id = beg ? "ULULF" : "ULPPL"; alts = beg ? ["ULPPL","FB5"] : ["ULULF","FB5"]; if (short && o.goal !== "kraft") { alts = [id, ...alts.filter(a => a !== "FB5")]; id = "FB5"; } }
  else { id = beg ? "UL6" : "PPL2"; alts = beg ? ["PPL2"] : ["UL6"]; }
  if (beg && n >= 5) note = "Für Einsteiger bringen 3–4 Tage praktisch denselben Fortschritt. Mehr Tage sind okay, wenn die Erholung passt.";
  if (o.goal === "kraft" && n === 3) note = "Kraft: die Hauptübungen kommen in jeder Einheit, abwechselnd schwer (wenige Wdh.) und mit mehr Wiederholungen.";
  return {id, why: SPLIT_WHY[id], alts: alts.filter(a => a !== id), note};
}

/* ---------- Satz-, Wiederholungs- und Pausenvorgaben ---------- */
function scheme(o, ex, heavy, mainLift) {
  const li = LVL[o.level] ?? 1, g = o.goal, smallIso = ["side","rear","calves","abs"].includes(ex.m);
  let r, rir, rest;
  if (g === "kraft" && mainLift) {
    r = heavy ? (li === 2 ? [3,5] : [4,6]) : [6,8]; rir = heavy && li === 0 ? 3 : 2; rest = heavy ? (li === 2 ? 210 : 180) : 150;
  } else if (ex.c) {
    r = g === "fit" ? [8,12] : (ex.kind === "bb" || ex.kind === "db" || ex.kind === "kb") ? [6,10] : [8,12];
    if (g === "kraft") r = [6,10];
    rir = g === "fit" ? 3 : [3,2,1][li];
    rest = g === "fit" ? 90 : (ex.kind === "m" || ex.kind === "c") ? 120 : (li === 0 ? 120 : 150);
  } else {
    r = smallIso ? [12,20] : (g === "fit" ? [12,15] : [10,15]);
    rir = g === "fit" ? 2 : [2,1,1][li];
    rest = g === "fit" ? 60 : smallIso ? 60 : 75;
  }
  if (ex.r && !(g === "kraft" && mainLift)) r = ex.r.slice();
  if (o.minutes <= 45 && !mainLift) rest = Math.max(60, rest - 30);   // knappe Zeit: Pausen leicht kürzen
  return {repMin: r[0], repMax: r[1], rir, rest};
}

/* geschätzte Minuten einer Einheit: 5 Min. Aufwärmen, je Satz ~40 s Arbeit, Pausen, 1 Min. Gerätewechsel, Aufwärmsätze für frühe Grundübungen */
function estMinutes(items) {
  let s = 300;
  items.forEach((it, i) => {
    const ex = EXMAP[it.ex] || {};
    s += it.sets * 40 + Math.max(0, it.sets - 1) * (it.rest || 90) + 60;
    if (ex.c && i < 2 && ex.kind !== "bw") s += 120;
  });
  return Math.round(s / 60);
}

/* Pro Muskel und Einheit: welche Muster als 1., 2. Übung (abwechselnd über die Woche, damit beide Zugrichtungen usw. vorkommen) */
function poolFor(m, exposure) {
  const alt = exposure % 2 === 1;
  switch (m) {
    case "quads": return [["squat"], ["quadiso","squat"]];
    case "hams": return alt ? [["hamiso","hinge"], ["hinge","hamiso"]] : [["hinge"], ["hamiso"]];
    case "chest": return [["hpush"], ["chestiso","hpush"]];
    case "back": return alt ? [["hpull"], ["vpull","hpull"]] : [["vpull"], ["hpull","vpull"]];
    case "front": return [["vpush"]];
    case "glutes": return [["glute"]];
    case "side": return [["side"]];
    case "rear": return [["rear"]];
    case "triceps": return [["tri"]];
    case "biceps": return [["bi"]];
    case "calves": return [["calf"]];
    case "abs": return [["core"]];
  }
  return [[]];
}

/* ---------- Plan erstellen ---------- */
function generate(o) {
  o = Object.assign({goal:"muskel", level:"int", days:3, minutes:60, equipment:[], prio:[], injuries:[], excluded:[], fav:[], skip:[]}, o);
  const skip = new Set(o.skip || []);
  const li = LVL[o.level] ?? 1;
  const eq = new Set(o.equipment), excl = new Set(o.excluded), fav = new Set(o.fav), prio = new Set(o.prio), prefer = new Set(o.prefer || []);
  const injured = new Set((o.injuries || []).flatMap(k => INJ[k] || []));
  const avail = EX.filter(e => !e.custom && hasNeed(e.need, eq) && !excl.has(e.id) && !injured.has(e.id) && !skip.has(e.m));
  const rec = recommendSplit(o);
  const splitId = o.split && SPLITS[o.split] && SPLITS[o.split].days.length === o.days ? o.split : rec.id;
  const T = weeklyTargets(o);
  for (const m of skip) T[m] = 0;
  const D = SPLITS[splitId].days.map(([name, type]) => ({name, type, items: []}));
  const credit = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  const usedWeek = {}, warnings = [];
  const maxSess = li === 0 ? 6 : li === 1 ? 8 : 10;
  const maxPerEx = 4;

  function score(e, patterns, role, day) {
    let sc = e.rank + patterns.indexOf(e.pat) * 3;
    if (o.level === "beg") sc += BEGIN_PEN[e.id] || 0;
    if (o.goal === "kraft" && role === 0) sc += STRENGTH_BIAS[e.id] || 0;
    if (fav.has(e.id)) sc -= 4;
    if (prefer.size && (e.need || "").split(/[+|]/).some(t => prefer.has(t))) sc -= 1.5;   // Gerät ist als konkretes Modell gewählt
    const used = usedWeek[e.id] || 0;
    if (o.goal === "kraft" && role === 0 && e.c) sc -= used * 2;      // Kraft: dieselbe Hauptübung festigen
    else sc += used * 2.5;                                             // sonst Abwechslung zwischen den Einheiten
    if (e.m === "hams" && e.pat === "hinge" && day.items.some(it => EXMAP[it.ex].pat === "hinge")) sc += 10;
    if (e.kind === "bw" && e.rank >= 9) sc += 2;
    return sc;
  }

  for (const m of MUSCLES) {
    if (skip.has(m)) continue;
    const dayIdx = D.map((d, i) => DAYTYPE[d.type].includes(m) ? i : -1).filter(i => i >= 0);
    if (!dayIdx.length) continue;
    let need = T[m] - credit[m];
    if (MIN_DIRECT[m] && o.goal !== "fit") need = Math.max(need, MIN_DIRECT[m][li]);
    if (prio.has(m)) need = Math.max(need, 4);
    if (o.goal === "kraft" && m === "front") need = Math.max(need, 3);   // Kraft: Schulterdrücken als eigene Hauptübung
    need = Math.round(need);
    if (need < 2) continue;
    const cap = maxSess + (prio.has(m) ? 2 : 0);
    const small = TIER[m] <= 1;
    // Häufigkeit: große Muskeln mind. 2×/Woche, ca. 3–4 Sätze pro Einheit; kleine Muskeln bis 5 Sätze in einer Einheit
    let exp;
    if (small && need <= 5) exp = 1;
    else exp = Math.min(dayIdx.length, Math.max(Math.ceil(need / cap), need >= 4 ? 2 : 1, Math.floor(need / 4)));
    // Ganzkörper: große Muskeln in jeder Einheit, sobald pro Einheit mind. ~2,5 Sätze zusammenkommen
    if (!small && dayIdx.every(i => D[i].type === "FB") && need / dayIdx.length >= 2.5) exp = dayIdx.length;
    if (exp > 1 && need / exp < 2) exp = Math.max(1, Math.floor(need / 2));
    // Tage wählen: die am wenigsten belasteten, direkt aufeinanderfolgende Einheiten möglichst vermeiden
    const chosen = pickDays(dayIdx, exp, D);
    const base = Math.floor(need / exp), extra = need % exp;
    const perEx = small ? maxPerEx + 1 : maxPerEx;
    chosen.forEach((di, k) => {
      let n = Math.min(cap, base + (k < extra ? 1 : 0));
      if (n < 2) return;
      let parts = n <= perEx ? [n] : n <= 2 * perEx ? [Math.ceil(n / 2), Math.floor(n / 2)] : [perEx, perEx, n - 2 * perEx];
      parts = parts.filter(p => p >= 2);
      const pools = poolFor(m, k);
      parts.forEach((p, j) => {
        const patterns = pools[Math.min(j, pools.length - 1)];
        const day = D[di], usedDay = new Set(day.items.map(it => it.ex));
        let cand = avail.filter(e => e.m === m && patterns.includes(e.pat) && !usedDay.has(e.id));
        if (!cand.length) cand = avail.filter(e => e.m === m && !usedDay.has(e.id));
        if (!cand.length) { if (j === 0 && k === 0) warnings.push(`Für ${MUSN[m]} gibt es mit deinen Geräten und Einschränkungen keine passende Übung.`); return; }
        cand.sort((a, b) => score(a, patterns, j, day) - score(b, patterns, j, day));
        const e = cand[0];
        usedWeek[e.id] = (usedWeek[e.id] || 0) + 1;
        day.items.push({ex: e.id, m, sets: p, role: j, exp: k});
        credit[m] += p;
        for (const [sm, w] of Object.entries(e.s)) credit[sm] += p * w;
      });
    });
  }

  // Ausgleich: Keine Einheit mit nur einer Übung – passende Übung von der vollsten Einheit verschieben
  for (let guard = 0; guard < 20; guard++) {
    const thin = D.find(d => d.items.length < 2); if (!thin) break;
    const donors = D.filter(d => d !== thin && d.items.length > 2).sort((a, b) => b.items.length - a.items.length);
    let moved = false;
    for (const dn of donors) {
      const cand = dn.items.slice().reverse().find(it => DAYTYPE[thin.type].includes(it.m) && !thin.items.some(x => x.ex === it.ex));
      if (cand) { dn.items.splice(dn.items.indexOf(cand), 1); thin.items.push(cand); moved = true; break; }
    }
    if (!moved) break;
  }
  // Bleibt eine Einheit zu dünn (viele Tage, wenig Volumen): eine Ergänzungsübung mit 2 Sätzen für den am wenigsten versorgten Muskel
  for (const d of D) {
    let g = 0;
    while (d.items.length < 2 && g++ < 4) {
      const used = new Set(d.items.map(it => it.ex));
      const ms = DAYTYPE[d.type].filter(m => !skip.has(m) && T[m] > 0 && avail.some(e => e.m === m && !used.has(e.id)))
        .sort((a, b) => credit[a] / T[a] - credit[b] / T[b]);
      if (!ms.length) break;
      const m = ms[0], pats = poolFor(m, 1)[0];
      const cand = avail.filter(e => e.m === m && !used.has(e.id)).sort((a, b) => score(a, pats, 1, d) - score(b, pats, 1, d));
      const e = cand[0]; usedWeek[e.id] = (usedWeek[e.id] || 0) + 1;
      d.items.push({ex: e.id, m, sets: 2, role: 1, exp: 0}); credit[m] += 2;
    }
  }

  // Vorgaben setzen, Kraft: Hauptübungen schwer/leicht im Wechsel
  const mainSeen = {};
  for (const d of D) for (const it of d.items) {
    const ex = EXMAP[it.ex];
    const mainLift = o.goal === "kraft" && it.role === 0 && ex.c && ex.kind === "bb" && ["quads","chest","hams","back","front"].includes(it.m);
    let heavy = false;
    if (mainLift) { mainSeen[it.ex] = (mainSeen[it.ex] || 0) + 1; heavy = mainSeen[it.ex] % 2 === 1; if (heavy) it.sets = Math.min(it.sets + 1, 5); }
    Object.assign(it, scheme(o, ex, heavy, mainLift));
    it.main = mainLift; it.heavy = heavy;
  }

  // Reihenfolge: Hauptübung Kraft, dann Grundübungen (Prioritäten zuerst), dann Isolation, Bauch zuletzt
  for (const d of D) {
    d.items.sort((a, b) => key(a) - key(b));
    function key(it) {
      const ex = EXMAP[it.ex];
      return (it.heavy ? 0 : 1000) + (it.m === "abs" ? 900 : 0) + (ex.c ? 0 : 400) + (prio.has(it.m) ? 0 : 200) + (3 - TIER[it.m]) * 20 + it.role * 5;
    }
  }

  // Zeitbudget einhalten: zuerst Sätze bei unwichtigeren Übungen kürzen, dann Übungen streichen
  for (const d of D) {
    let guard = 200;
    while (estMinutes(d.items) > o.minutes && guard-- > 0) {
      const val = it => (prio.has(it.m) ? 100 : 0) + TIER[it.m] * 15 + (EXMAP[it.ex].c ? 20 : 0) + (it.main ? 200 : 0) - it.role * 8;
      const cut = d.items.filter(it => it.sets > 2).sort((a, b) => val(a) - val(b))[0];
      const drop = d.items.filter(it => !it.main).sort((a, b) => val(a) - val(b))[0];
      if (cut && (!drop || val(cut) <= val(drop) + 25)) cut.sets--;
      else if (drop && d.items.length > 2) d.items.splice(d.items.indexOf(drop), 1);
      else if (cut) cut.sets--;
      else break;
    }
  }

  const vol = weeklyVolume(D);
  const short = MUSCLES.filter(m => T[m] >= 4 && vol[m] < T[m] * 0.7 && avail.some(e => e.m === m) && D.some(d => DAYTYPE[d.type].includes(m)));
  if (short.length) warnings.push(`Die Zeit reicht nicht für das volle Wochenvolumen bei: ${short.map(m => `${MUSN[m]} (${fmt1(vol[m])} von ${T[m]} Sätzen)`).join(", ")}. Mehr Minuten pro Einheit oder ein Tag mehr gleicht das aus.`);

  const mesoLen = li === 0 ? 6 : li === 1 ? 5 : 4;
  return {
    v: 2, name: `${GOALS[o.goal]} · ${SPLITS[splitId].n}`, goal: o.goal, split: splitId, splitWhy: SPLIT_WHY[splitId], splitNote: rec.note, alts: [rec.id, ...rec.alts].filter(a => a !== splitId),
    days: D.map(d => ({name: d.name, type: d.type, items: d.items.map(it => ({ex: it.ex, m: it.m, sets: it.sets, repMin: it.repMin, repMax: it.repMax, rir: it.rir, rest: it.rest, main: !!it.main, heavy: !!it.heavy}))})),
    targets: T, warnings, opts: o, meso: {n: 1, len: mesoLen}, log: []
  };
}
function setsOf(d) { return d.items.reduce((s, it) => s + it.sets, 0); }
function combos(arr, k) { if (k === 0) return [[]]; if (arr.length < k) return []; const [h, ...t] = arr; return combos(t, k - 1).map(c => [h, ...c]).concat(combos(t, k)); }
function pickDays(dayIdx, exp, D) {
  if (exp >= dayIdx.length) return dayIdx.slice();
  let best = null, bestSc = Infinity;
  for (const c of combos(dayIdx, exp)) {
    // Belastung der Tage; große Grundübungen zählen stärker, damit jeder Tag eine ausgewogene Basis bekommt
    let sc = c.reduce((s, i) => s + D[i].items.reduce((t, it) => t + it.sets * (TIER[it.m] >= 3 ? 1.5 : 1), 0), 0);
    if (sc < bestSc) { bestSc = sc; best = c; }
  }
  return best;
}
function fmt1(v) { return (Math.round(v * 10) / 10).toString().replace(".", ","); }

/* effektive Wochensätze: Zielmuskel 1, Mitbelastung anteilig */
function weeklyVolume(days) {
  const v = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  for (const d of days) for (const it of d.items) {
    const ex = EXMAP[it.ex]; if (!ex) continue;
    v[ex.m] = (v[ex.m] || 0) + it.sets;
    for (const [sm, w] of Object.entries(ex.s)) v[sm] += it.sets * w;
  }
  return v;
}

/* ---------- Mesozyklus: Aufbauwochen mit sinkendem RIR, dann Deload ---------- */
function weeksBetween(a, b) { return Math.floor((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 864e5 / 7); }
function addDays(iso, n) { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
/* Liefert den Stand des Zyklus; rollt bei Bedarf in den nächsten Zyklus weiter (gibt dann rolled=true) */
function mesoState(plan, today) {
  if (!plan || !plan.meso) return null;
  const ms = plan.meso;
  if (!ms.start) ms.start = today;
  let rolled = false;
  while (weeksBetween(ms.start, today) >= ms.len) { ms.start = addDays(ms.start, ms.len * 7); ms.n = (ms.n || 1) + 1; rolled = true; }
  const week = Math.max(0, weeksBetween(ms.start, today));
  const deload = week === ms.len - 1 || (ms.deloadUntil && today <= ms.deloadUntil);
  return {n: ms.n || 1, week, len: ms.len, deload: !!deload, rolled};
}
/* RIR je Woche: erste Woche +1, letzte Aufbauwoche −1 (näher ans Muskelversagen), Deload 4 */
function rirFor(it, st) {
  if (!st) return it.rir;
  if (st.deload) return Math.max(it.rir, 4);
  const load = st.len - 1;
  let adj = 0;
  if (st.week === 0) adj = 1; else if (load >= 4 && st.week === load - 1) adj = -1; else if (load === 3 && st.week === 2) adj = -1;
  return Math.max(0, Math.min(5, it.rir + adj));
}
function deloadSets(n) { return Math.max(1, Math.ceil(n / 2)); }

/* Ausdauer-/Konditionsübungen: Stufe statt kg, Minuten bzw. Wdh. statt Gewichtssteigerung */
function isCardio(exId) { const e = EXMAP[exId]; return !!e && e.kind === "cardio"; }
/* ---------- Progression pro Übung ---------- */
function stepFor(ex, level) {
  if (!ex) return 2.5;
  if (ex.kind === "bw") return 0;
  if (ex.kind === "db") return 2;
  if (ex.kind === "kb") return 4;
  if ((ex.pat === "squat" || ex.pat === "hinge") && (ex.kind === "bb" || (ex.kind === "m" && ex.c))) return level === "beg" ? 5 : 2.5;
  return 2.5;
}
/* Satztypen (optional, ältere Daten haben keinen): "warm" = Aufwärmsatz (zählt nirgends), "drop" = Drop-Satz, "fail" = bis zum Versagen.
   Aufwärmsätze liefern kein 1RM, damit Bestleistungen, Empfehlungen und Statistiken nur Arbeitssätze sehen. */
const e1rm = s => s && s.type === "warm" ? 0 : (s.kg || 0) * (1 + ((s.reps || 0) + (s.rir || 0)) / 30);
const roundTo = (v, st) => Math.round(v / st) * st;
/* history: [{date, sets:[{kg,reps,rir}]}] neueste zuerst. Liefert Empfehlung für heute. */

/* ---------- Gewichtsstufen ----------
   Hat eine Übung eine hinterlegte Gewichtsliste (ex.stack, z. B. vom Foto des Steckgewichts: 5, 10, 15 … oder mit
   Zusatzgewicht 7,5, 12,5 …), rechnen Empfehlung, Folgesätze und Aufwärmsätze nur mit diesen echten Stufen.
   Ohne Liste gilt der übliche Gewichtsschritt (stepFor). */
function wgrid(ex, level) {
  const st = ex && Array.isArray(ex.stack) && ex.stack.length ? [...new Set(ex.stack.map(Number).filter(v => v > 0))].sort((a, b) => a - b) : null;
  const step = stepFor(ex, level) || 2.5;
  if (!st) return {stack: null, floor: v => Math.floor(v / step + 1e-9) * step, up: kg => kg + step, down: kg => kg - step, near: v => Math.round(v / step) * step, r: v => roundTo(v, 0.5)};
  const floor = v => { let r = st[0]; for (const x of st) if (x <= v + 1e-9) r = x; return r; };
  const up = kg => { const n = st.find(x => x > kg + 1e-9); return n == null ? st[st.length - 1] : n; };
  const down = kg => { let r = st[0]; for (const x of st) if (x < kg - 1e-9) r = x; return r; };
  const near = v => st.reduce((a, x) => Math.abs(x - v) < Math.abs(a - v) ? x : a, st[0]);
  return {stack: st, floor, up, down, near, r: v => v};
}
function recommend(exId, target, history, ctx) {
  ctx = ctx || {};
  const ex = EXMAP[exId], level = ctx.level || "int";
  if (ex && ex.kind === "cardio") return {kind: "new", kg: null, reps: null, text: ex.pat === "cond" && /treadmill|crosstrainer|rower_c|stairclimber|bike|battle_rope/.test(exId) ? "Ausdauer: Stufe/Tempo und Minuten eintragen. Steigere zuerst die Dauer, dann die Stufe." : "Kondition: sauber und explosiv, Wiederholungen eintragen."};
  const tg = target || {repMin: 8, repMax: 12, rir: 2};
  const last = history && history[0];
  if (!last || !last.sets || !last.sets.length) {
    if (ctx.kg) return {kind: "new", kg: ctx.kg, reps: tg.repMax, text: `Startgewicht ${num(ctx.kg)} kg aus deinem Plan. Ziel: ${tg.repMin}–${tg.repMax} Wdh. mit ${tg.rir} Wdh. im Tank.`};
    return {kind: "new", kg: null, reps: tg.repMin, text: `Erstes Mal: wähle ein Gewicht, mit dem du ${tg.repMin}–${tg.repMax} saubere Wdh. schaffst und noch ${tg.rir} im Tank hast.`};
  }
  // bewertet werden nur Arbeitssätze: Aufwärm- und Drop-Sätze sind absichtlich leichter und würden die Steigerung blockieren
  const all = last.sets.filter(s => s.reps > 0 && s.type !== "warm");
  const sets = all.filter(s => s.type !== "drop").length ? all.filter(s => s.type !== "drop") : all;
  const kg = Math.max(...sets.map(s => s.kg || 0));
  const top = sets.filter(s => (s.kg || 0) === kg);
  const bw = ex && ex.kind === "bw" && !kg;
  const G = wgrid(ex, level);
  let out;
  if (ctx.deload) {
    out = {kind: "deload", kg: kg ? G.r(G.floor(kg * 0.9)) : null, reps: tg.repMin, text: `Deload-Woche: ${kg ? "ca. 10 % leichter, " : ""}halbe Satzzahl, ${tg.rir} Wdh. im Tank. Ziel ist Erholung.`};
  } else if (ctx.longBreak) {
    out = {kind: "down", kg: kg ? G.r(G.floor(kg * 0.9)) : null, reps: tg.repMin, text: `Längere Pause: heute ca. 10 % leichter und ruhig angehen. Nächstes Mal geht es normal weiter.`};
  } else {
    const allTop = top.length >= Math.min(sets.length, 2) && sets.every(s => s.reps >= tg.repMax && (s.rir == null || s.rir >= tg.rir - 0));
    const tooHard = sets.some(s => s.reps < tg.repMin && s.rir != null && s.rir < tg.rir);
    const up1 = G.up(kg), step = up1 - kg;
    if (bw) {
      const best = Math.max(...sets.map(s => s.reps));
      out = allTop ? {kind: "up", kg: null, reps: tg.repMax, text: `Alle Sätze am oberen Ende. Mach die Übung schwerer (langsamer, Zusatzgewicht) oder erhöhe auf ${tg.repMax + 3} Wdh.`}
                   : {kind: "hold", kg: null, reps: Math.min(best + 1, tg.repMax), text: `Ziel: je Satz 1 Wdh. mehr als letztes Mal (bestes: ${best}).`};
    } else if (allTop || (kg > 0 && Math.max(...top.map(s => s.reps)) >= tg.repMax + 2)) {
      // Steigerung: mindestens ein Gewichtsschritt; lag der beste Satz deutlich über dem Ziel, entsprechend mehr
      // (aus dem geschätzten Maximum, höchstens +10 % auf einmal)
      const bestTop = top.slice().sort((a, b) => e1rm(b) - e1rm(a))[0];
      const max1 = e1rm(Object.assign({}, bestTop, {rir: bestTop.rir == null ? tg.rir : bestTop.rir}));
      const mid = Math.round((tg.repMin + tg.repMax) / 2);
      const byMax = G.floor(max1 / (1 + (mid + tg.rir) / 30));
      // nur alle Sätze übertroffen rechtfertigt einen größeren Sprung; ein einzelner frischer Satz gibt einen normalen Schritt
      const up = allTop ? Math.max(up1, Math.min(byMax, G.floor(kg * 1.10))) : up1;
      const jump = kg > 0 ? step / kg : 1;
      if (G.stack && up1 <= kg) out = {kind: "reps", kg, reps: tg.repMax + 2, text: `${num(kg)} kg ist die höchste hinterlegte Stufe. Geh auf ${tg.repMax + 2} Wdh. oder mach die Bewegung langsamer.`};
      else if (jump > 0.12 && tg.repMax < 25) out = {kind: "reps", kg, reps: tg.repMax + 2, text: `${num(step)} kg mehr wäre ein Sprung von ${Math.round(jump * 100)} %. Bleib bei ${num(kg)} kg und geh auf ${tg.repMax + 2} Wdh., dann steigern.`};
      else out = {kind: "up", kg: G.r(up), reps: tg.repMin, why: {kg, reps: bestTop.reps, max: Math.round(max1 * 10) / 10},
        text: `Letztes Mal ${num(kg)} kg × ${bestTop.reps}${allTop ? " in allen Sätzen" : ""} (Ziel ${tg.repMin}–${tg.repMax}). Heute ${num(G.r(up))} kg (+${num(Math.round((G.r(up) - kg) * 100) / 100)} kg), Ziel ${tg.repMin}–${tg.repMax} Wdh.`};
    } else if (tooHard) {
      { const dk = G.stack ? Math.min(G.floor(kg * 0.95), G.down(kg)) : roundTo(kg * 0.95, 0.5);
      out = {kind: "down", kg: dk, reps: tg.repMin, text: `Letztes Mal unter ${tg.repMin} Wdh. und zu nah am Versagen. Heute ${num(dk)} kg.`}; }
    } else {
      const best = Math.max(...top.map(s => s.reps));
      out = {kind: "hold", kg, reps: Math.min(best + 1, tg.repMax), text: `Gleiches Gewicht (${num(kg)} kg), Ziel: 1 Wdh. mehr pro Satz.`};
    }
  }
  // Stagnation: 3 Einheiten ohne Steigerung der Leistung
  if (history.length >= 3 && !ctx.deload) {
    const best = h => Math.max(...h.sets.map(e1rm));
    const [a, b, c] = [best(history[0]), best(history[1]), best(history[2])];
    if (c > 0 && Math.max(a, b) <= c * 1.005) out.stall = `Seit 3 Einheiten kein Fortschritt. Prüfe Schlaf und Pausen; hält es an, tausche die Variante oder mach einen Deload.`;
  }
  return out;
}
function num(v) { return (Math.round(v * 10) / 10).toString().replace(".", ","); }

/* ---------- Anpassung nach dem Training ----------
   feel: "leicht" | "passt" | "hart"; workout: {exercises:[{ex, sets:[{kg,reps,rir}]}]}
   prevBest(exId): bestes e1RM der vorigen Einheit dieser Übung oder null
   Ändert nur Satzzahlen der heute trainierten Plan-Übungen, nie die Übungsauswahl. */
/* opt.mfb: Rückmeldung je Muskel (+1 = mehr ging, 0 = passend, −1 = zu viel oder Muskelkater bis heute); sie hat Vorrang vor dem
   Gesamtgefühl. opt.rec: geschätzte Erholung je Muskel VOR dieser Einheit; war ein Muskel noch nicht erholt, gibt es keinen Satz mehr. */
function adapt(plan, dayIdx, workout, feel, prevBest, weekKey, opt) {
  const out = [], mfb = (opt && opt.mfb) || {}, rec = (opt && opt.rec) || {};
  if (!plan || !plan.days || !plan.days[dayIdx]) return out;
  plan.adapted = plan.adapted || {};
  const day = plan.days[dayIdx];
  const T = plan.targets || {};
  // Leistungstrend dieser Einheit
  let down = 0, up = 0, cmp = 0;
  for (const e of workout.exercises) {
    const pb = prevBest(e.ex); if (!pb) continue;
    const now = Math.max(...e.sets.map(e1rm)); cmp++;
    if (now < pb * 0.97) down++; else if (now > pb * 1.01) up++;
  }
  const declining = cmp >= 2 && down / cmp >= 0.5;
  // gemeldete Anstrengung vs. Ziel
  let rirDiff = 0, rirN = 0;
  for (const e of workout.exercises) { const it = day.items.find(x => x.ex === e.ex); if (!it) continue; for (const s of e.sets) if (s.rir != null) { rirDiff += s.rir - it.rir; rirN++; } }
  const easy = rirN ? rirDiff / rirN >= 1 : true;
  const vol = weeklyVolume(plan.days);
  const muscles = [...new Set(workout.exercises.map(e => (EXMAP[e.ex] || {}).m).filter(Boolean))];
  for (const m of muscles) {
    const k = weekKey + ":" + m;   // höchstens eine Änderung pro Muskel und Woche
    if (plan.adapted[k]) continue;
    const items = day.items.filter(it => it.m === m || (EXMAP[it.ex] || {}).m === m);
    if (!items.length) continue;
    const explicit = mfb[m] != null;
    const r = explicit ? mfb[m] : feel === "leicht" ? 1 : feel === "hart" ? -1 : 0;
    if (r > 0 && !declining && (explicit || easy)) {
      if (rec[m] != null && rec[m] < 70) { out.push(`${MUSN[m]}: kein Satz mehr, war vor dem Training erst zu ${rec[m]} % erholt`); continue; }
      const cap = Math.round((T[m] || 10) * 1.5);
      const it = items.slice().sort((a, b) => a.sets - b.sets)[0];
      if (vol[m] + 1 <= cap && it.sets < 5) { it.sets++; plan.adapted[k] = 1; out.push(`${MUSN[m]}: +1 Satz bei ${EXMAP[it.ex].n} (${explicit ? "deine Rückmeldung: mehr ging" : "Training war leicht"})`); }
    } else if (r < 0 || declining) {
      const it = items.slice().sort((a, b) => b.sets - a.sets)[0];
      if (it.sets > 2) { it.sets--; plan.adapted[k] = 1; out.push(`${MUSN[m]}: −1 Satz bei ${EXMAP[it.ex].n} (${declining ? "Leistung gesunken" : explicit ? "deine Rückmeldung: zu viel oder Muskelkater" : "Training war hart"})`); }
    }
  }
  // Ermüdung über mehrere Einheiten: Deload vorschlagen
  plan.recent = (plan.recent || []).concat([{feel, declining}]).slice(-3);
  const strain = plan.recent.filter(r => r.feel === "hart" || r.declining).length;
  plan.suggestDeload = strain >= 2;
  return out;
}

/* Nächste Einheit im Plan: nach der zuletzt absolvierten Plan-Einheit weiter */
function nextDay(plan, workouts) {
  if (!plan || !plan.days.length) return 0;
  const done = workouts.filter(w => w.planDay != null && w.planId === plan.id).sort((a, b) => b.start - a.start);
  if (!done.length) return 0;
  return (done[0].planDay + 1) % plan.days.length;
}

/* ---------- Scheibenrechner ----------
   Welche Scheiben pro Seite? Gierig von groß nach klein (bei den üblichen Scheiben 25/20/15/10/5/2,5/1,25 optimal).
   Ist das Ziel nicht genau steckbar, wird das nächstniedrigere erreichbare Gewicht genannt. */
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
function barFor(ex) {
  if (!ex || ex.kind !== "bb" || /^lm_/.test(ex.id)) return null;    // Landmine: einseitig beladen, kein Stangengewicht
  return /(^|\+|\|)ez(\+|\||$)/.test(ex.need || "") ? "ez" : "bb";
}
function plateCalc(total, bar, plates) {
  plates = (plates || PLATES).slice().sort((a, b) => b - a);
  total = +total || 0; bar = +bar || 0;
  if (total <= bar) return {perSide: [], achieved: bar, exact: Math.abs(total - bar) < 0.01, below: total < bar - 0.01};
  let side = (total - bar) / 2 + 1e-9; const per = [];
  for (const p of plates) while (side >= p) { per.push(p); side -= p; }
  const achieved = Math.round((bar + 2 * per.reduce((a, b) => a + b, 0)) * 100) / 100;
  return {perSide: per, achieved, exact: Math.abs(achieved - total) < 0.01, below: false};
}

/* ---------- Aufwärmsätze ----------
   Ansteigende, kurze Sätze vor der ersten Grundübung eines Muskels: Gewicht steigt, Wiederholungen sinken,
   damit Gelenke und Bewegungsmuster vorbereitet sind, ohne zu ermüden. Sie zählen nicht als Arbeitssätze. */
function warmupSets(ex, work, opt) {
  opt = opt || {};
  work = +work || 0;
  if (!ex || !ex.c || ex.kind === "bw" || ex.kind === "cardio" || work <= 0) return [];
  const bar = barFor(ex) ? (+opt.bar || (barFor(ex) === "ez" ? 10 : 20)) : 0;
  const step = bar ? 2.5 : (stepFor(ex, opt.level) || 2.5);
  const G = wgrid(ex, opt.level), down = v => bar ? Math.floor(v / step + 1e-9) * step : (G.stack ? (v < G.stack[0] ? 0 : G.floor(v)) : Math.floor(v / step + 1e-9) * step);
  let plan;
  if (bar) plan = work >= 60 ? [[0.5, 8], [0.7, 5], [0.85, 3]] : work >= 40 ? [[0.55, 6], [0.8, 3]] : [[0.7, 5]];
  else plan = work >= 20 ? [[0.5, 10], [0.75, 5]] : [[0.6, 8]];
  const out = [];
  if (bar && work >= bar * 1.5) out.push({kg: bar, reps: 10, bar: true});
  for (const [pct, reps] of plan) {
    const kg = Math.max(bar, down(work * pct));
    if (kg <= 0 || kg >= work - 0.01) continue;
    if (out.length && kg <= out[out.length - 1].kg + 0.01) continue;   // keine doppelten oder fallenden Stufen
    out.push({kg, reps});
  }
  return out;
}

/* ---------- Erholung je Muskel (Schätzung) ----------
   Jeder harte Satz erzeugt Ermüdung im Zielmuskel (Hilfsmuskeln anteilig), die über die Erholungszeit linear abklingt:
   große Muskeln ca. 72 h, mittlere 60 h, kleine 48 h. Nahe am Versagen (RIR 0–1) zählt ein Satz etwas mehr, mit viel
   Reserve (RIR 4+) weniger. 8 frische, harte Sätze = 0 % erholt. Das ist ein Richtwert, keine Messung. */
const REC_H = {quads: 72, hams: 72, glutes: 72, back: 72, chest: 72, lowback: 72, front: 60, side: 60, rear: 60, traps: 60, adductors: 60,
  biceps: 48, triceps: 48, calves: 48, abs: 48, forearms: 48, tibialis: 48};
const REC_CAP = 8;
function recovery(workouts, now) {
  now = now || Date.now();
  const F = {};
  (workouts || []).forEach(w => {
    const t = w.end || w.start || (w.date ? new Date(w.date + "T18:00:00").getTime() : 0);
    const h = (now - t) / 3600000;
    if (!(h >= 0) || h > 96) return;
    (w.exercises || []).forEach(e => {
      const ex = EXMAP[e.ex]; if (!ex || isCardio(ex.id)) return;
      const hard = (e.sets || []).filter(s => s.done !== false && (s.reps || 0) > 0 && s.type !== "warm");
      hard.forEach(s => {
        const f = s.rir == null ? 1 : s.rir <= 1 ? 1.15 : s.rir >= 4 ? 0.7 : 1;
        const add = (m, k) => { const T = REC_H[m] || 60; if (h < T) F[m] = (F[m] || 0) + f * k * (1 - h / T); };
        add(ex.m, 1); Object.entries(ex.s || {}).forEach(([m, k]) => add(m, k));
      });
    });
  });
  const out = {};
  Object.keys(REC_H).forEach(m => out[m] = Math.round(100 * (1 - Math.min(1, (F[m] || 0) / REC_CAP))));
  return out;
}
/* Stunden bis ein Muskel wieder >= 90 % erholt ist (grob, für Hinweise) */
function hoursToFresh(workouts, m, now) {
  now = now || Date.now();
  for (let h = 0; h <= 96; h += 6) if (recovery(workouts, now + h * 3600000)[m] >= 90) return h;
  return 96;
}

/* Harte Sätze je Muskel aus echten Trainings (Hilfsmuskeln anteilig, wie beim Plan). Aufwärmsätze und Ausdauer zählen nicht. */
function setsByMuscle(workouts) {
  const v = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  (workouts || []).forEach(w => (w.exercises || []).forEach(e => {
    const ex = EXMAP[e.ex]; if (!ex || isCardio(ex.id)) return;
    const n = (e.sets || []).filter(s => s.done !== false && (s.reps || 0) > 0 && s.type !== "warm").length; if (!n) return;
    if (ex.m in v) v[ex.m] += n;
    for (const [sm, k] of Object.entries(ex.s || {})) if (sm in v) v[sm] += n * k;
  }));
  return v;
}

/* ---------- Übertragung zwischen Geräten ohne Cloud: Sicherung zusammenführen ----------
   Trainings: Vereinigung über die ID; gibt es eine ID auf beiden Geräten, gewinnt die zuletzt beendete Fassung.
   Ernährungstage: Vereinigung über das Datum; gleiche Einträge werden nicht doppelt übernommen, Wasser = höherer Wert.
   Plan, Profil und Einstellungen bleiben die dieses Geräts (sind sie leer, kommen sie aus der Datei);
   Körpergewichte und eigene Lebensmittel werden vereinigt. Ein laufendes Training wird nie übernommen. */
function mergeData(local, inc) {
  const L = local || {}, I = inc || {}, out = {M: JSON.parse(JSON.stringify(L.M || {})), DAYS: JSON.parse(JSON.stringify(L.DAYS || {})), WORKOUTS: JSON.parse(JSON.stringify(L.WORKOUTS || {}))};
  const st = {workouts: 0, days: 0, entries: 0, weights: 0, products: 0};
  const t = w => (w && (w.end || w.start)) || 0;
  for (const [id, w] of Object.entries(I.WORKOUTS || {})) {
    if (!out.WORKOUTS[id]) { out.WORKOUTS[id] = JSON.parse(JSON.stringify(w)); st.workouts++; }
    else if (t(w) > t(out.WORKOUTS[id])) out.WORKOUTS[id] = JSON.parse(JSON.stringify(w));
  }
  const sig = e => [e.pid, e.name, e.g, e.kcal, e.t || ""].join("|");
  for (const [d, day] of Object.entries(I.DAYS || {})) {
    if (!out.DAYS[d]) { out.DAYS[d] = JSON.parse(JSON.stringify(day)); st.days++; continue; }
    const tgt = out.DAYS[d]; tgt.meals = tgt.meals || {};
    for (const [m, list] of Object.entries((day && day.meals) || {})) {
      const have = new Set((tgt.meals[m] || []).map(sig)); tgt.meals[m] = tgt.meals[m] || [];
      for (const e of list || []) if (!have.has(sig(e))) { tgt.meals[m].push(JSON.parse(JSON.stringify(e))); have.add(sig(e)); st.entries++; }
    }
    if (day.water != null) tgt.water = Math.max(+tgt.water || 0, +day.water || 0);
  }
  const IM = I.M || {}, OM = out.M;
  const ws = new Map((OM.weights || []).map(w => [w.d, w]));
  for (const w of IM.weights || []) if (!ws.has(w.d)) { ws.set(w.d, w); st.weights++; }
  OM.weights = [...ws.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
  OM.products = OM.products || {};
  for (const [k, v] of Object.entries(IM.products || {})) if (!OM.products[k]) { OM.products[k] = v; st.products++; }
  // Eigene Übungen, Gewichtsstufen und Fotos: fehlende ergänzen, vorhandene dieses Geräts behalten
  const ids = new Set((OM.custom || []).map(c => c.id)); OM.custom = OM.custom || [];
  for (const c of IM.custom || []) if (c && c.id && !ids.has(c.id)) { OM.custom.push(JSON.parse(JSON.stringify(c))); ids.add(c.id); st.custom = (st.custom || 0) + 1; }
  for (const key of ["stacks", "photos"]) { OM[key] = OM[key] || {}; for (const [k, v] of Object.entries(IM[key] || {})) if (OM[key][k] == null) OM[key][k] = JSON.parse(JSON.stringify(v)); }
  for (const k of Object.keys(IM)) if (k !== "active" && k !== "lastBackup" && (OM[k] == null || (typeof OM[k] === "object" && !Array.isArray(OM[k]) && !Object.keys(OM[k]).length))) OM[k] = JSON.parse(JSON.stringify(IM[k]));
  return {data: out, stats: st};
}

/* ---------- Anpassung der Folgesätze im laufenden Training ----------
   Nach jedem Arbeitssatz: Lag er deutlich über dem Wiederholungsziel (oder mit viel mehr Reserve als geplant),
   steigt das Gewicht der nächsten Sätze; lag er darunter oder zu nah am Versagen, sinkt es. Grundlage ist das
   geschätzte Maximum aus Gewicht, Wiederholungen und RIR (Epley). Die nächsten Sätze zielen auf das obere Ende
   des Bereichs mit dem geplanten RIR, gerundet auf den Gewichtsschritt des Geräts, höchstens ±10 % auf einmal.
   Rückgabe null = Gewicht passt. */
/* Gewicht der Folgesätze nach einem Arbeitssatz. Aus Gewicht, Wdh. und RIR wird das Maximum geschätzt (Epley mit RIR)
   und daraus das Gewicht, bei dem dieselben Wiederholungen (in den Zielbereich geklemmt) mit dem geplanten RIR gelingen.
   Angepasst wird, wenn die Wdh. aus dem Zielbereich fallen oder der RIR um 2+ vom Ziel abweicht (am Bereichsrand schon ab 1).
   Kleinere Abweichungen ändern nur das Wiederholungsziel (nextSetReps). Höchstens ±10 % pro Schritt, mindestens eine Stufe. */
function nextSetKg(exId, target, set, level) {
  const ex = EXMAP[exId]; if (!ex || ex.kind === "bw" || isCardio(exId) || !set || set.type === "warm" || set.type === "drop") return null;
  const tg = target || {repMin: 8, repMax: 12, rir: 2}, kg = +set.kg || 0, reps = +set.reps || 0; if (!kg || !reps) return null;
  const tRir = tg.rir == null ? 2 : tg.rir, rir = set.rir == null ? tRir : +set.rir, dev = rir - tRir;
  const max1 = kg * (1 + (reps + rir) / 30), G = wgrid(ex, level), fl = G.floor;
  const goal = Math.max(tg.repMin, Math.min(tg.repMax, reps)), ideal = max1 / (1 + (goal + tRir) / 30);
  const easy = reps > tg.repMax || dev >= 2 || (reps >= tg.repMax && dev >= 1);
  const hard = reps < tg.repMin || dev <= -2 || (reps <= tg.repMin && dev <= -1);
  const rirTxt = set.rir != null && dev !== 0 ? `RIR ${rir} statt ${tRir}` : "";
  const repTxt = reps > tg.repMax || reps < tg.repMin ? `${reps} Wdh. statt ${tg.repMin}–${tg.repMax}` : `${reps} Wdh.`;
  const why = [repTxt, rirTxt].filter(Boolean).join(" mit ");
  let to = null;
  const repsAt = w => 30 * (max1 / w - 1) - tRir; // mögliche Wdh. bei Gewicht w mit Ziel-RIR
  if (easy && !hard && ideal < G.up(kg) - 1e-9) { const u = G.up(kg); if (u > kg && repsAt(u) >= tg.repMin - 1e-9 && repsAt(kg) > tg.repMax - 1e-9) to = u; }
  else if (hard && !easy && ideal > G.down(kg) + 1e-9) { const d = G.down(kg); if (d > 0 && d < kg && repsAt(kg) < tg.repMin - 1e-9 && repsAt(d) <= tg.repMax + 1e-9) to = d; }
  else if (easy && !hard && ideal >= G.up(kg) - 1e-9) to = Math.min(fl(ideal), Math.max(G.up(kg), fl(kg * 1.10)));
  else if (hard && !easy && ideal <= G.down(kg) + 1e-9) { to = Math.max(G.near(Math.min(ideal, G.down(kg))), fl(kg * 0.90)); if (to >= kg || to <= 0) to = null; }
  else if (easy && hard) { // z. B. viele Wdh. bei RIR 0: nur nach dem geschätzten Maximum
    if (ideal >= G.up(kg) - 1e-9) to = Math.min(fl(ideal), Math.max(G.up(kg), fl(kg * 1.10)));
    else if (ideal <= G.down(kg) + 1e-9) { to = Math.max(G.near(Math.min(ideal, G.down(kg))), fl(kg * 0.90)); if (to >= kg || to <= 0) to = null; }
  }
  if (to != null && Math.abs(to - kg) < 1e-9) to = null;
  return to == null ? null : {kg: Math.round(to * 100) / 100, why, max: Math.round(max1 * 10) / 10};
}

/* Wiederholungsziel für einen Folgesatz: Aus dem erledigten Satz (Gewicht, Wdh., RIR) wird das geschätzte Maximum
   berechnet und daraus, wie viele Wiederholungen beim Gewicht des Folgesatzes mit dem geplanten RIR möglich sind.
   Ohne Zusatzgewicht (Körpergewicht): erreichte Wdh., korrigiert um die Abweichung vom geplanten RIR. */
function nextSetReps(exId, target, set, kg) {
  const ex = EXMAP[exId]; if (!ex || isCardio(exId) || !set || set.type === "warm" || set.type === "drop") return null;
  const tg = target || {repMin: 8, repMax: 12, rir: 2}, reps = +set.reps || 0; if (!reps) return null;
  const rir = set.rir == null ? tg.rir : set.rir, w0 = +set.kg || 0, w = kg == null ? w0 : +kg;
  let r;
  if (ex.kind === "bw" || !w0 || !w) r = reps + (rir - tg.rir);
  else r = 30 * (w0 * (1 + (reps + rir) / 30) / w - 1) - tg.rir;
  return Math.max(1, Math.min(50, Math.round(r + 1e-9)));
}

/* ---------- Eigene Übungen (z. B. per Foto vom Gerät angelegt) ----------
   Werden zur Laufzeit in EX/EXMAP eingetragen, damit Verlauf, Empfehlungen, Erholung, Wochenbericht und Plan
   sie wie eingebaute Übungen behandeln. Der automatische Planer wählt sie nicht von selbst (custom: true). */
function setCustom(list) {
  for (let i = EX.length - 1; i >= 0; i--) if (EX[i].custom) { delete EXMAP[EX[i].id]; EX.splice(i, 1); }
  (list || []).forEach(c => {
    if (!c || !c.id || !c.n) return;
    const e = Object.assign({pat: "custom", need: "", rank: 5, m: "back", s: {}, c: 0, kind: "m", r: null}, c, {custom: true});
    if (!MUSN[e.m]) e.m = "back";
    e.s = Object.fromEntries(Object.entries(e.s || {}).filter(([k, v]) => MUSN[k] && k !== e.m && v > 0 && v <= 1));
    EX.push(e); EXMAP[e.id] = e;
  });
}
/* Gewichtsstufen je Übung (auch für eingebaute Übungen, z. B. das Latziehen im eigenen Studio) */
function setStacks(map) { EX.forEach(e => { const v = map && map[e.id]; if (Array.isArray(v) && v.length) e.stack = v.slice(); else delete e.stack; }); }
/* Gewichtsliste aus Stapelwerten und Zusatzgewichten bilden (z. B. 5…100 + 2,5 → 5, 7,5, 10, 12,5 …); lbs → kg */
function stackFrom(steps, addons, unit) {
  const f = unit === "lbs" ? 0.45359237 : 1, base = [...new Set((steps || []).map(Number).filter(v => v > 0))].sort((a, b) => a - b);
  const out = new Set(base.map(v => Math.round(v * f * 10) / 10));
  (addons || []).map(Number).filter(a => a > 0).forEach(a => base.forEach(v => out.add(Math.round((v + a) * f * 10) / 10)));
  return [...out].sort((a, b) => a - b);
}


/* ---------- Gleiche Einheiten wiederholen ----------
   Tage desselben Typs (Push A / Push B …) bleiben identisch, und der Ablauf eines Trainings
   (Übungen, Reihenfolge, Supersätze, Satzzahl) wird zur Vorlage für die nächste Einheit dieses Typs. */
function dayGroup(d) {
  if (d && d.type) return "t:" + d.type;
  return "n:" + String((d && d.name) || "").toLowerCase().replace(/\s+([a-e]|[1-6])$/, "").trim();
}
function sameSiblings(P, di) {
  const k = dayGroup(P.days[di]);
  return P.days.map((d, i) => i).filter(i => i !== di && dayGroup(P.days[i]) === k);
}
const daySig = d => JSON.stringify((d && d.items) || []);
const cloneItems = items => JSON.parse(JSON.stringify(items || []));
/* Alle Tage einer Gruppe an einen Quelltag angleichen; srcOf(indizes) wählt den Quelltag */
function unifySame(P, srcOf) {
  const groups = {}, out = [];
  P.days.forEach((d, i) => (groups[dayGroup(d)] = groups[dayGroup(d)] || []).push(i));
  for (const idx of Object.values(groups)) {
    if (idx.length < 2) continue;
    const src = srcOf ? srcOf(idx) : idx[0], sig = daySig(P.days[src]);
    for (const j of idx) if (j !== src && daySig(P.days[j]) !== sig) { P.days[j].items = cloneItems(P.days[src].items); out.push({to: j, from: src}); }
  }
  return out;
}
/* Geänderte Tage (gegenüber prevSig) auf ihre Geschwister kopieren; gibt die neuen Signaturen zurück */
function syncSame(P, prevSig) {
  if (prevSig && prevSig.length === P.days.length) {
    const done = new Set();
    P.days.forEach((d, i) => {
      if (done.has(i)) return; const sig = daySig(d); if (sig === prevSig[i]) return;
      done.add(i); for (const j of sameSiblings(P, i)) { if (daySig(P.days[j]) !== sig) P.days[j].items = cloneItems(d.items); done.add(j); }
    });
  }
  return P.days.map(daySig);
}
/* Ablauf eines Trainings in seinen Plan-Tag schreiben. w.exercises: {ex, sets:[{type}], ss, target, onlyToday, orig}
   „Nur heute“-Übungen zählen nicht (bei Ersetzen bleibt die ursprüngliche Übung). Gibt true zurück, wenn sich etwas geändert hat. */
function workoutToDay(P, w) {
  const d = P && w && w.planDay != null ? P.days[w.planDay] : null; if (!d) return false;
  const old = d.items || [], used = new Set(), items = [], o = P.opts || {goal: "muskel", level: "int", minutes: 60};
  for (const e of w.exercises || []) {
    const id = e.onlyToday ? e.orig : e.ex; if (!id || !EXMAP[id] || items.some(it => it.ex === id)) continue;
    const k = old.findIndex((x, i) => x.ex === id && !used.has(i)); let it;
    if (k >= 0) { used.add(k); it = {...old[k]}; }
    else { const ex = EXMAP[id], t = e.target || {}, sc = scheme(o, ex, false, false); it = {ex: id, m: ex.m, ...sc, sets: t.sets || sc.sets || 3}; if (t.repMin) { it.repMin = t.repMin; it.repMax = t.repMax || it.repMax; } if (t.rir != null) it.rir = t.rir; }
    if (!e.onlyToday) {
      const n = (e.sets || []).filter(x => x.type !== "warm").length; if (!w.deload && n > 0) it.sets = n;
      if (e.ss) it.ss = e.ss; else delete it.ss;
    }
    items.push(it);
  }
  if (!items.length) return false;
  old.forEach((x, i) => { if (x.missing && !used.has(i)) items.push(x); });
  if (JSON.stringify(items) === daySig(d)) return false;
  d.items = items; return true;
}
const API = {isCardio, IMPLIED, hasEq, LOWER, UPPER, MUSCLES, MUSN, TIER, PAT, EX, EXMAP, INJ, INJN, GOALS, LEVELS, SPLITS, SPLIT_WHY, DAYTYPE, hasNeed, weeklyTargets, recommendSplit, generate, scheme, estMinutes, weeklyVolume, mesoState, rirFor, deloadSets, recommend, adapt, nextDay, e1rm, stepFor, PLATES, barFor, plateCalc, warmupSets, REC_H, recovery, hoursToFresh, setsByMuscle, mergeData, nextSetKg, nextSetReps, wgrid, setCustom, setStacks, stackFrom, dayGroup, sameSiblings, unifySame, syncSame, workoutToDay};
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.Planner = API;
})(typeof window !== "undefined" ? window : this);
