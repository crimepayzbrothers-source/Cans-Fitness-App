const P = require("./planner.js");
const ALL = ["rack","db","bench","incline","cable","latpull","cablerow","rowmachine","legpress","hack","smith","legext","legcurl","chestpress","pecdeck","shoulderpress","pullup","dip","hipthrust","abduct","calf","ez","kb"];
const HOME = ["db","bench","incline","pullup"];
// Maschinenstudio nur mit den neu eingebauten Geräten (Oktober 2026)
const GER = require("./geraete.js");
const FITX_B = GER.STUDIOS.find(x => x.id === "fitx_belegt").eq, FITX_T = GER.STUDIOS.find(x => x.id === "fitx_typisch").eq;
const MACH = ["legpress_s","beltsquat","vsquat","legcurl_st","calfpress","chestlying","declinechest","pecbent","lateralm2","latm","highrow","lowrow","tbarm","shrugm","abslying","cablehi","cablelo","dipmach","revfly","abductm","adductm","deadliftm"];
const profiles = [
  ["Einsteiger, 2 Tage, 60 Min, Studio", {goal:"muskel",level:"beg",days:2,minutes:60,equipment:ALL}],
  ["Einsteiger, 3 Tage, 45 Min, Studio", {goal:"muskel",level:"beg",days:3,minutes:45,equipment:ALL}],
  ["Fortgeschritten, 4 Tage, 60 Min, Muskelaufbau", {goal:"muskel",level:"int",days:4,minutes:60,equipment:ALL}],
  ["Erfahren, 5 Tage, 75 Min, Muskelaufbau", {goal:"muskel",level:"adv",days:5,minutes:75,equipment:ALL}],
  ["Erfahren, 6 Tage, 75 Min, Muskelaufbau", {goal:"muskel",level:"adv",days:6,minutes:75,equipment:ALL}],
  ["Kraft, Fortgeschritten, 3 Tage, 75 Min", {goal:"kraft",level:"int",days:3,minutes:75,equipment:ALL}],
  ["Kraft, Erfahren, 4 Tage, 90 Min", {goal:"kraft",level:"adv",days:4,minutes:90,equipment:ALL}],
  ["Wenig Zeit: 30 Min, 3 Tage", {goal:"muskel",level:"int",days:3,minutes:30,equipment:ALL}],
  ["Zuhause: Kurzhanteln, Bank, Klimmzugstange", {goal:"muskel",level:"int",days:3,minutes:60,equipment:HOME}],
  ["Priorität Schultern + Arme, 4 Tage", {goal:"muskel",level:"int",days:4,minutes:75,equipment:ALL,prio:["side","biceps","triceps"]}],
  ["Knie + unterer Rücken, 3 Tage", {goal:"muskel",level:"int",days:3,minutes:60,equipment:ALL,injuries:["knie","ruecken"]}],
  ["Fettabbau, Fortgeschritten, 4 Tage, 45 Min", {goal:"fett",level:"int",days:4,minutes:45,equipment:ALL}],
  ["Allgemeine Fitness, Einsteiger, 2 Tage, 45 Min", {goal:"fit",level:"beg",days:2,minutes:45,equipment:ALL}],
  ["Nur Körpergewicht", {goal:"fit",level:"beg",days:3,minutes:45,equipment:[]}],
  ["Neue Maschinen, 4 Tage, 60 Min", {goal:"muskel",level:"int",days:4,minutes:60,equipment:MACH}],
  ["Neue Maschinen, Einsteiger, 3 Tage", {goal:"muskel",level:"beg",days:3,minutes:60,equipment:MACH}],
  ["Nur hoher + tiefer Kabelzug + KH", {goal:"muskel",level:"int",days:3,minutes:60,equipment:["cablehi","cablelo","db","bench"]}],
  ["Power Tower + Landmine + Rack", {goal:"kraft",level:"int",days:3,minutes:75,equipment:["rack","bench","landmine","vkr"]}],
  ["FitX belegt, 4 Tage, 60 Min", {goal:"muskel",level:"int",days:4,minutes:60,equipment:FITX_B}],
  ["FitX typisch, 5 Tage, 75 Min", {goal:"muskel",level:"adv",days:5,minutes:75,equipment:FITX_T}]
];
const verbose = process.argv.includes("-v");
let fails = 0;
const res = [];
for (const [label, o] of profiles) {
  const p = P.generate(o);
  const vol = P.weeklyVolume(p.days);
  const issues = [];
  p.days.forEach(d => {
    const ids = d.items.map(i => i.ex);
    if (new Set(ids).size !== ids.length) issues.push(`${d.name}: doppelte Übung`);
    if (d.items.length < 2) issues.push(`${d.name}: zu wenige Übungen (${d.items.length})`);
    const mins = P.estMinutes(d.items);
    if (mins > o.minutes) issues.push(`${d.name}: ${mins} Min > ${o.minutes}`);
    d.items.forEach((it, i) => { if (it.repMin > it.repMax || it.sets < 1) issues.push(`${d.name}: Schema kaputt`); });
    const hinges = d.items.filter(i => P.EXMAP[i.ex].pat === "hinge").length; if (hinges > 1) issues.push(`${d.name}: 2× Hüftbeuge`);
    // Isolation vor Grundübung desselben Muskels?
    d.items.forEach((it, i) => { const e = P.EXMAP[it.ex]; if (!e.c) { const later = d.items.slice(i + 1).find(x => P.EXMAP[x.ex].c && P.EXMAP[x.ex].m === e.m); if (later) issues.push(`${d.name}: Isolation vor Grundübung (${e.n})`); } });
  });
  // beide Zugrichtungen, wenn Geräte vorhanden
  const pats = new Set(p.days.flatMap(d => d.items.map(i => P.EXMAP[i.ex].pat)));
  if (o.equipment.includes("latpull") && !(pats.has("vpull") && pats.has("hpull"))) issues.push("Rücken: nicht beide Zugrichtungen");
  if (o.injuries) { const bad = new Set(o.injuries.flatMap(k => P.INJ[k])); p.days.forEach(d => d.items.forEach(i => { if (bad.has(i.ex)) issues.push(`Beschwerde-Übung drin: ${i.ex}`); })); }
  for (const m of P.MUSCLES) { if (p.targets[m] > 0 && m !== "front" && vol[m] > p.targets[m] * 1.6 + 2) issues.push(`${P.MUSN[m]}: ${vol[m]} >> Ziel ${p.targets[m]}`); }
  if (issues.length) fails++;
  res.push({label, split: p.split, days: p.days.length, mins: p.days.map(d => P.estMinutes(d.items)), vol, T: p.targets, warnings: p.warnings, issues});
  if (verbose) {
    console.log(`\n=== ${label} → ${p.name} (${p.split})`);
    p.days.forEach(d => console.log(`  ${d.name} [${P.estMinutes(d.items)} Min]: ` + d.items.map(i => `${P.EXMAP[i.ex].n} ${i.sets}×${i.repMin}-${i.repMax}@${i.rir}${i.heavy ? "!" : ""}`).join(" | ")));
    console.log("  Volumen: " + P.MUSCLES.map(m => `${m} ${Math.round(vol[m]*10)/10}/${p.targets[m]}`).join(", "));
    if (p.warnings.length) console.log("  Hinweise: " + p.warnings.join(" / "));
  }
  console.log(`${issues.length ? "FAIL" : "ok  "} ${label}: ${p.split}, Minuten ${res[res.length-1].mins.join("/")}${issues.length ? " → " + issues.join("; ") : ""}`);
}
// Progression
const h = [{date:"2026-10-20",sets:[{kg:80,reps:10,rir:2},{kg:80,reps:10,rir:2},{kg:80,reps:10,rir:2}]}];
const t = {repMin:6,repMax:10,rir:2};
const r1 = P.recommend("bench", t, h, {level:"int"}); console.log("Progression oben:", r1.kind, r1.kg);
const r2 = P.recommend("bench", t, [{date:"x",sets:[{kg:80,reps:8,rir:2},{kg:80,reps:7,rir:1}]}], {level:"int"}); console.log("Progression Mitte:", r2.kind, r2.kg, r2.reps);
const r3 = P.recommend("bench", t, [{date:"x",sets:[{kg:80,reps:5,rir:0},{kg:80,reps:4,rir:0}]}], {level:"int"}); console.log("Progression zu schwer:", r3.kind, r3.kg);
const r4 = P.recommend("lat_raise", {repMin:12,repMax:20,rir:1}, [{date:"x",sets:[{kg:8,reps:20,rir:1},{kg:8,reps:20,rir:2}]}], {level:"int"}); console.log("Kleiner Sprung:", r4.kind, r4.kg, r4.reps);
const st = [{sets:[{kg:80,reps:8,rir:2}]},{sets:[{kg:80,reps:8,rir:2}]},{sets:[{kg:80,reps:8,rir:2}]}];
console.log("Stagnation:", !!P.recommend("bench", t, st, {}).stall);
console.log("Deload:", P.recommend("bench", t, h, {deload:true}).kg);
// Meso
const plan = P.generate(profiles[2][1]); plan.meso.start = "2026-09-01";
const ms = P.mesoState(plan, "2026-10-27"); console.log("Meso:", JSON.stringify(ms), plan.meso.start);
// Adapt
const w = {exercises: plan.days[0].items.map(i => ({ex:i.ex, sets:[{kg:50,reps:12,rir:4}]}))};
const before = plan.days[0].items.map(i => i.sets).join(",");
const log = P.adapt(plan, 0, w, "leicht", () => 40, "2026-W44");
console.log("Adapt leicht:", before, "→", plan.days[0].items.map(i => i.sets).join(","), log.length);
const log2 = P.adapt(plan, 0, w, "leicht", () => 40, "2026-W44"); console.log("gleiche Woche nochmal:", log2.length);
// Geräte-Logik: voller Kabelzug ersetzt hohen und tiefen, einzelner Turm nicht umgekehrt
const okImp = P.hasNeed("cablehi", new Set(["cable2"])) && P.hasNeed("cablelo", new Set(["cableadj"])) && !P.hasNeed("cable", new Set(["cablehi"]));
console.log("Kabel-Logik:", okImp ? "ok" : "FEHLER"); if (!okImp) fails++;
// Ausdauerübungen werden nie automatisch eingeplant; jede Übung hat gültige Muskeln
const cardioPlanned = profiles.some(([l, o]) => P.generate(o).days.some(d => d.items.some(i => P.isCardio(i.ex))));
const badMus = P.EX.filter(e => !P.MUSN[e.m] || Object.keys(e.s).some(m => !P.MUSN[m])).map(e => e.id);
console.log("Ausdauer nicht eingeplant:", cardioPlanned ? "FEHLER" : "ok", "| Muskeln gültig:", badMus.length ? "FEHLER " + badMus : "ok"); if (cardioPlanned || badMus.length) fails++;
// Alle Hersteller-Modelle: eindeutige IDs, Name und Serie vorhanden
const ids = GER.MODELS.map(m => m.id), dupM = ids.filter((x, i) => ids.indexOf(x) !== i);
const brands = [...new Set(GER.MODELS.map(m => m.brand))].map(b => `${b} ${GER.MODELS.filter(m => m.brand === b).length}`).join(", ");
console.log("Modelle:", dupM.length || GER.MODELS.some(m => !m.name || !m.series) ? "FEHLER" : `ok (${brands})`); if (dupM.length) fails++;
// gym80: jedes Modell hat Nummer, Namen, Serie
const badG = GER.GYM80.filter(g => !g.nr || !g.name || !g.series); console.log("gym80-Datensätze vollständig:", badG.length ? "FEHLER" : `ok (${GER.GYM80.length} Modelle, ${GER.GYM80.filter(g => !g.eq.length).length} bewusst nicht zugeordnet)`); if (badG.length) fails++;
// Scheibenrechner: jedes Gewicht im 2,5-kg-Raster 20–300 kg ist mit Standardscheiben genau steckbar; sonst nächstniedriger Wert
let plBad = [];
for (let kg = 20; kg <= 300; kg += 2.5) { const r = P.plateCalc(kg, 20); if (!r.exact || r.achieved !== kg) plBad.push(kg); }
const odd = P.plateCalc(101, 20), few = P.plateCalc(100, 20, [20, 10]);
const plOk = !plBad.length && !odd.exact && odd.achieved === 100 && few.exact && few.perSide.join() === "20,20";
console.log("Scheibenrechner:", plOk ? "ok" : "FEHLER " + plBad.slice(0, 5)); if (!plOk) fails++;
// Aufwärmsätze: steigend, unter dem Arbeitsgewicht, nur Grundübungen, Langhantel im 2,5-kg-Raster und >= Stange
let wuBad = [];
for (const e of P.EX) for (const W of [12, 25, 40, 62.5, 100, 180]) {
  const ws = P.warmupSets(e, W);
  if (!e.c || e.kind === "bw" || P.isCardio(e.id)) { if (ws.length) wuBad.push(e.id + " (Isolation)"); continue; }
  const bar = P.barFor(e) ? (P.barFor(e) === "ez" ? 10 : 20) : 0;
  ws.forEach((w, i) => { if (w.kg >= W || (i && w.kg <= ws[i - 1].kg) || w.reps < 1 || (bar && (w.kg < bar || Math.abs(w.kg / 2.5 - Math.round(w.kg / 2.5)) > 1e-9))) wuBad.push(`${e.id}@${W}`); });
}
console.log("Aufwärmsätze:", wuBad.length ? "FEHLER " + wuBad.slice(0, 6) : "ok"); if (wuBad.length) fails++;
// Erholung: frisch ohne Training, sinkt mit mehr Sätzen, steigt mit der Zeit, nach 72 h wieder 100 %
{ const now = Date.now(), w = (h, n, rir) => ({end: now - h * 36e5, exercises: [{ex: "bench", sets: Array.from({length: n}, () => ({kg: 80, reps: 8, rir, done: true}))}]});
  const r0 = P.recovery([], now), a = P.recovery([w(0, 4, 2)], now).chest, b = P.recovery([w(0, 8, 2)], now).chest, c = P.recovery([w(24, 4, 2)], now).chest, d = P.recovery([w(73, 8, 0)], now).chest;
  const hard = P.recovery([w(0, 4, 0)], now).chest, easy = P.recovery([w(0, 4, 4)], now).chest, warm = P.recovery([{end: now, exercises: [{ex: "bench", sets: [{kg: 40, reps: 8, type: "warm"}]}]}], now).chest;
  const ok = Object.values(r0).every(v => v === 100) && b < a && a < c && d === 100 && hard < easy && warm === 100 && P.recovery([w(0, 4, 2)], now).triceps > a;
  console.log("Erholung:", ok ? `ok (4 Sätze: ${a} %, 8 Sätze: ${b} %, nach 24 h: ${c} %)` : "FEHLER"); if (!ok) fails++; }
// Sätze je Muskel aus Trainings: Hauptmuskel voll, Hilfsmuskel anteilig, Aufwärmsätze nicht
{ const v = P.setsByMuscle([{exercises: [{ex: "bench", sets: [{kg: 60, reps: 8}, {kg: 60, reps: 8}, {kg: 20, reps: 10, type: "warm"}, {kg: 60, reps: 0}]}]}]);
  const ok = v.chest === 2 && v.triceps === 1 && v.front === 1 && v.back === 0;
  console.log("Sätze je Muskel:", ok ? "ok" : "FEHLER " + JSON.stringify(v)); if (!ok) fails++; }
// Rückmeldung je Muskel: +1 erhöht, −1 senkt, nicht erholter Muskel bekommt keinen Satz mehr, Vorrang vor dem Gesamtgefühl
{ const mk = () => { const pl = P.generate(profiles[2][1]); return pl; };
  const pl = mk(), d0 = pl.days[0], ms = [...new Set(d0.items.map(i => P.EXMAP[i.ex].m))];
  const wk = {exercises: d0.items.map(i => ({ex: i.ex, sets: [{kg: 50, reps: 10, rir: 2}]}))};
  const sum = (p, m) => p.days[0].items.filter(i => P.EXMAP[i.ex].m === m).reduce((a, i) => a + i.sets, 0);
  const [mA, mB, mC] = ms; const bA = sum(pl, mA), bB = sum(pl, mB), bC = mC ? sum(pl, mC) : 0;
  const log = P.adapt(pl, 0, wk, "passt", () => 50, "2026-W45", {mfb: {[mA]: 1, [mB]: -1, ...(mC ? {[mC]: 1} : {})}, rec: mC ? {[mC]: 50} : {}});
  const ok = sum(pl, mA) === bA + 1 && sum(pl, mB) === bB - 1 && (!mC || sum(pl, mC) === bC) && log.some(t => /erholt/.test(t) || !mC);
  const pl2 = mk(); const b2 = sum(pl2, mA); P.adapt(pl2, 0, wk, "leicht", () => 50, "2026-W45", {mfb: {[mA]: -1}});
  const ok2 = sum(pl2, mA) === b2 - 1;
  console.log("Rückmeldung je Muskel:", ok && ok2 ? "ok (" + log.join(" | ") + ")" : "FEHLER " + log.join(" | ")); if (!(ok && ok2)) fails++; }
// Satztypen: Aufwärmsätze liefern kein 1RM; normale/Drop/Versagen schon; ältere Sätze ohne Typ unverändert
{ const ok = P.e1rm({kg: 100, reps: 5, type: "warm"}) === 0 && P.e1rm({kg: 100, reps: 5}) > 100 && P.e1rm({kg: 60, reps: 10, type: "drop"}) > 60 && P.e1rm({kg: 80, reps: 8, type: "fail"}) === P.e1rm({kg: 80, reps: 8});
  const rec = P.recommend("bench", {repMin: 6, repMax: 10, rir: 2, sets: 3}, [{sets: [{kg: 80, reps: 10, rir: 2}]}], {});
  console.log("Satztypen:", ok && rec.kg >= 80 ? "ok" : "FEHLER"); if (!(ok && rec.kg >= 80)) fails++; }
// Zusammenführen zweier Geräte: Vereinigung ohne Doppelte, neueste Fassung gewinnt, Plan des Geräts bleibt
{ const A = {M: {plan: {id: "pA"}, weights: [{d: "2026-10-01", kg: 80}], products: {x: 1}}, DAYS: {"2026-10-01": {meals: {fr: [{pid: "a", name: "Hafer", g: 50, kcal: 370}]}, water: 1}}, WORKOUTS: {w1: {id: "w1", start: 1, end: 10}, w2: {id: "w2", start: 5, end: 6}}};
  const B = {M: {plan: {id: "pB"}, weights: [{d: "2026-10-01", kg: 81}, {d: "2026-10-05", kg: 80.5}], products: {y: 2}, active: {id: "x"}}, DAYS: {"2026-10-01": {meals: {fr: [{pid: "a", name: "Hafer", g: 50, kcal: 370}, {pid: "b", name: "Milch", g: 200, kcal: 64}]}, water: 2}, "2026-10-02": {meals: {}}}, WORKOUTS: {w2: {id: "w2", start: 5, end: 9, v: "neu"}, w3: {id: "w3", start: 20, end: 30}}};
  const r = P.mergeData(A, B), d = r.data;
  const ok = Object.keys(d.WORKOUTS).length === 3 && d.WORKOUTS.w2.v === "neu" && d.DAYS["2026-10-01"].meals.fr.length === 2 && d.DAYS["2026-10-01"].water === 2 && d.DAYS["2026-10-02"] && d.M.plan.id === "pA" && d.M.weights.length === 2 && d.M.weights[0].kg === 80 && d.M.products.y === 2 && !d.M.active && A.WORKOUTS.w3 === undefined;
  const again = P.mergeData(d, B).stats; const ok2 = again.workouts === 0 && again.entries === 0 && again.days === 0;
  console.log("Zusammenführen:", ok && ok2 ? "ok " + JSON.stringify(r.stats) : "FEHLER " + JSON.stringify(r.stats)); if (!(ok && ok2)) fails++; }
// Progression: Folgesätze im Training und Steigerung fürs nächste Mal
{ const tg = {repMin: 6, repMax: 10, rir: 3, sets: 3};
  const a = P.nextSetKg("bench", tg, {kg: 100, reps: 12, rir: 3}), b = P.nextSetKg("bench", tg, {kg: 100, reps: 8, rir: 3}), c = P.nextSetKg("bench", tg, {kg: 100, reps: 4, rir: 1}),
        d = P.nextSetKg("bench", tg, {kg: 100, reps: 30, rir: 5}), w = P.nextSetKg("bench", tg, {kg: 40, reps: 20, type: "warm"}), x = P.nextSetKg("bench", tg, {kg: 100, reps: 12, rir: 0});
  const r1 = P.recommend("bench", tg, [{sets: [{kg: 100, reps: 12, rir: 3}, {kg: 100, reps: 9}, {kg: 100, reps: 8}]}], {});
  const r2 = P.recommend("bench", tg, [{sets: [{kg: 100, reps: 13, rir: 3}, {kg: 100, reps: 13, rir: 3}, {kg: 100, reps: 12, rir: 3}]}], {});
  const r3 = P.recommend("bench", tg, [{sets: [{kg: 100, reps: 10, rir: 3}, {kg: 100, reps: 10, rir: 3}, {kg: 80, reps: 5, rir: 0, type: "drop"}]}], {});
  const ok = a && a.kg === 102.5 && b === null && c && c.kg === 90 && d && d.kg === 110 && w === null && x === null && r1.kg === 102.5 && r2.kg === 110 && r3.kind === "up";
  console.log("Progression:", ok ? "ok (100×12 → nächste Sätze 102,5 kg; nächstes Mal bis +10 %)" : "FEHLER " + JSON.stringify({a, b, c, d, r1: r1.kg, r2: r2.kg, r3: r3.kind})); if (!ok) fails++; }
// Wiederholungsziel der Folgesätze
{ const tg = {repMin: 8, repMax: 12, rir: 1};
  const a = P.nextSetReps("bench", tg, {kg: 40, reps: 14, rir: 1}, 40), b = P.nextSetReps("bench", tg, {kg: 40, reps: 9, rir: 1}, 40),
        c = P.nextSetReps("bench", {repMin: 6, repMax: 10, rir: 3}, {kg: 100, reps: 12, rir: 3}, 102.5), d = P.nextSetReps("bench", tg, {kg: 40, reps: 12}, 40),
        w = P.nextSetReps("bench", tg, {kg: 20, reps: 10, type: "warm"}, 40);
  const ok = a === 14 && b === 9 && c === 11 && d === 12 && w === null;
  console.log("Wiederholungsziel:", ok ? "ok (40×14 → nächster Satz 14 Wdh.; 100×12 → 102,5 kg × 11)" : "FEHLER " + JSON.stringify({a, b, c, d, w})); if (!ok) fails++; }
// Sprache: Mahlzeiten aus Text ohne KI
{ const S = require("./sprache.js");
  const cases = [
    ["einen halben Apfel und eine halbe Salami-Pizza", [["Apfel", 85], ["Pizza Salami", 190]]],
    ["zwei Scheiben Vollkornbrot mit Butter", [["Vollkornbrot", 100], ["Butter", 10]]],
    ["ein Glas Milch, eine Banane und 30 g Whey", [["Milch", 200], ["Banane", 120], ["Whey", 30]]],
    ["0,5 l Apfelschorle", [["Apfelschorle", 500]]],
    ["eine Kugel Eis", [["Eis", 60]]],
    ["3 Eier", [["Ei", 165]]],
    ["eine Tasse Kaffee mit Milch", [["Kaffee mit Milch", 250]]],
    ["ein Paar Wiener", [["Wiener Würstchen", 120]]],
    ["ein Stück Pizza", [["Pizza", 90]]],
    ["Pizza mit Salami", [["Pizza Salami", 380]]],
  ];
  const bad = [];
  for (const [t, exp] of cases) { const r = S.parseMeal(t); const got = r.items.map(i => [i.name, i.grams]); if (JSON.stringify(got) !== JSON.stringify(exp) || r.unknown.length) bad.push(t + " → " + JSON.stringify(got) + (r.unknown.length ? " ?" + r.unknown : "")); }
  const unk = S.parseMeal("Linsen-Dal von meiner Mutter"); if (unk.items.length || unk.unknown.length !== 1) bad.push("Unbekanntes wird nicht gemeldet");
  const dupNames = S.FOODS.map(f => f.name).filter((n, i, a) => a.indexOf(n) !== i); if (dupNames.length) bad.push("doppelt: " + dupNames);
  // Alkohol (7 kcal/g) steckt nicht in den Makros, daher Bier und Wein ausgenommen
  const badVals = S.FOODS.filter(f => !["Bier", "Wein"].includes(f.name) && (!(f.kcal >= 0 && f.kcal <= 900) || Math.abs(f.p * 4 + f.c * 4 + f.f * 9 - f.kcal) > Math.max(25, f.kcal * .2))); if (badVals.length) bad.push("Nährwerte unstimmig: " + badVals.map(f => f.name).join(", "));
  console.log("Sprache:", bad.length ? "FEHLER\n  " + bad.join("\n  ") : `ok (${S.FOODS.length} Lebensmittel, ${cases.length} Sätze)`); if (bad.length) fails++; }
// Gewichtsstufen und eigene Übungen
{ const tg = {repMin: 8, repMax: 12, rir: 2, sets: 3}, bad = [];
  P.setStacks({latpull: P.stackFrom([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60], [2.5])});
  const st = P.EXMAP.latpull.stack, on = v => st.includes(v);
  const r1 = P.recommend("latpull", tg, [{sets: [{kg: 50, reps: 12, rir: 2}, {kg: 50, reps: 12, rir: 2}, {kg: 50, reps: 12, rir: 2}]}], {});
  if (r1.kg !== 52.5) bad.push("Steigerung mit Zusatzgewicht " + r1.kg);
  const r2 = P.recommend("latpull", tg, [{sets: [{kg: 50, reps: 5, rir: 0}, {kg: 50, reps: 5, rir: 0}]}], {}); if (!on(r2.kg) || r2.kg >= 50) bad.push("Abstufung " + r2.kg);
  const r3 = P.recommend("latpull", tg, [{sets: [{kg: 50, reps: 12, rir: 2}]}], {deload: true}); if (!on(r3.kg)) bad.push("Deload nicht auf Stufe " + r3.kg);
  for (const [kg, reps, rir] of [[30, 16, 2], [30, 5, 0], [42.5, 14, 3], [60, 15, 2]]) { const n = P.nextSetKg("latpull", tg, {kg, reps, rir}); if (n && !on(n.kg)) bad.push(`Folgesatz ${kg}×${reps} → ${n.kg} nicht auf Stufe`); }
  const top = P.recommend("latpull", tg, [{sets: [{kg: 62.5, reps: 12, rir: 2}, {kg: 62.5, reps: 12, rir: 2}]}], {}); if (top.kind !== "reps") bad.push("Höchste Stufe: " + top.kind);
  if (P.warmupSets(P.EXMAP.latpull, 50).some(w => !on(w.kg))) bad.push("Aufwärmen nicht auf Stufen");
  if (JSON.stringify(P.stackFrom([10, 20], [], "lbs")) !== "[4.5,9.1]") bad.push("Pfund-Umrechnung");
  P.setStacks({}); if (P.EXMAP.latpull.stack) bad.push("Stufen nicht entfernt");
  const r0 = P.recommend("latpull", tg, [{sets: [{kg: 50, reps: 12, rir: 2}, {kg: 50, reps: 12, rir: 2}]}], {}); if (r0.kg !== 52.5) bad.push("ohne Stufen verändert " + r0.kg);
  P.setCustom([{id: "cx_t", n: "Testgerät", m: "chest", s: {triceps: .5, xyz: 1}, pat: "hpush", kind: "m", c: 1}]);
  if (!P.EXMAP.cx_t || P.EXMAP.cx_t.s.xyz || !P.recommend("cx_t", tg, [{sets: [{kg: 40, reps: 10}]}], {}).text) bad.push("eigene Übung");
  if (profiles.some(([, o]) => P.generate(o).days.some(d => d.items.some(i => i.ex === "cx_t")))) bad.push("Planer wählt eigene Übung selbst");
  P.setCustom([]); if (P.EXMAP.cx_t || P.EX.some(e => e.custom)) bad.push("eigene Übung nicht entfernt");
  const mg = P.mergeData({M: {custom: [{id: "a", n: "A"}], stacks: {x: [1]}, photos: {}}}, {M: {custom: [{id: "a", n: "A2"}, {id: "b", n: "B"}], stacks: {x: [2], y: [3]}, photos: {b: {id: "ph"}}}}).data.M;
  if (mg.custom.length !== 2 || mg.custom[0].n !== "A" || mg.stacks.x[0] !== 1 || !mg.stacks.y || !mg.photos.b) bad.push("Zusammenführen eigener Übungen");
  console.log("Gewichtsstufen/eigene Übungen:", bad.length ? "FEHLER " + bad.join("; ") : "ok"); if (bad.length) fails++; }
// Gleiche Einheiten wiederholen
{ const bad = [], PL = require("./planner.js");
  const P = PL.generate({goal: "muskel", level: "int", days: 4, minutes: 60, equipment: ALL, split: "UP4"});
  const names = P.days.map(d => d.name).join(",");
  if (!/Push A.*Pull A.*Push B.*Pull B/.test(names)) bad.push("Split UP4 erwartet, ist " + names);
  else {
    const iA = 0, iB = 2, differ = JSON.stringify(P.days[iA].items) !== JSON.stringify(P.days[iB].items);
    const ch = PL.unifySame(P, idx => idx[0]);
    if (JSON.stringify(P.days[iA].items) !== JSON.stringify(P.days[iB].items) || JSON.stringify(P.days[1].items) !== JSON.stringify(P.days[3].items)) bad.push("angleichen");
    if (differ && !ch.some(c => c.to === iB && c.from === iA)) bad.push("Änderungsliste");
    let sig = PL.syncSame(P, null);
    // Änderung an Push A → Push B folgt, Pull bleibt
    const pull = JSON.stringify(P.days[1].items); P.days[iA].items.pop(); sig = PL.syncSame(P, sig);
    if (P.days[iB].items.length !== P.days[iA].items.length || JSON.stringify(P.days[1].items) !== pull) bad.push("sync A→B");
    // Änderung an Push B → Push A folgt
    P.days[iB].items[0].sets = 5; sig = PL.syncSame(P, sig); if (P.days[iA].items[0].sets !== 5) bad.push("sync B→A");
    // Training → Plan: getauscht, Reihenfolge, Satz extra, nur-heute
    const it = P.days[iA].items, ids = it.map(x => x.ex);
    const extra = PL.EX.find(e => !ids.includes(e.id) && e.m === "chest" && !e.custom), today1 = PL.EX.find(e => !ids.includes(e.id) && e.m === "triceps");
    const w = {planDay: iA, deload: false, exercises: [
      {ex: ids[1], sets: [{}, {}, {}]}, {ex: ids[0], sets: [{type: "warm"}, {}, {}, {}, {}]},
      {ex: extra.id, sets: [{}, {}, {}], target: {sets: 3, repMin: 10, repMax: 12, rir: 2}, ss: "A"},
      {ex: today1.id, sets: [{}, {}], onlyToday: true},
      {ex: today1.id + "_x", sets: [{}]},
      ...ids.slice(3).map(x => ({ex: x, sets: [{}, {}, {}]}))]};
    w.exercises[4] = {ex: extra.id, onlyToday: true, orig: ids[2], sets: [{}]}; // ids[2] nur heute ersetzt → bleibt
    const changed = PL.workoutToDay(P, w); sig = PL.syncSame(P, sig);
    const got = P.days[iA].items.map(x => x.ex);
    const want = [ids[1], ids[0], extra.id, ids[2], ...ids.slice(3)];
    if (!changed || got.join() !== want.join()) bad.push("Reihenfolge " + got.map(x => PL.EXMAP[x].n).join("|"));
    if (P.days[iA].items[1].sets !== 4) bad.push("Satzzahl ohne Aufwärmen " + P.days[iA].items[1].sets);
    if (P.days[iA].items[2].ss !== "A" || P.days[iA].items[2].repMin !== 10) bad.push("neue Übung Ziel/Supersatz");
    if (got.includes(today1.id)) bad.push("nur heute übernommen");
    if (P.days[iB].items.map(x => x.ex).join() !== got.join()) bad.push("Push B folgt nicht");
    // Deload ändert die Satzzahl nicht
    const before = P.days[iA].items[0].sets; PL.workoutToDay(P, {planDay: iA, deload: true, exercises: P.days[iA].items.map(x => ({ex: x.ex, sets: [{}]}))});
    if (P.days[iA].items[0].sets !== before) bad.push("Deload");
    if (PL.workoutToDay(P, {planDay: iA, exercises: P.days[iA].items.map(x => ({ex: x.ex, sets: Array(x.sets).fill({}), ss: x.ss}))})) bad.push("unverändert meldet Änderung");
  }
  // Pläne ohne type: Gruppierung über den Namen
  if (PL.dayGroup({name: "Push A"}) !== PL.dayGroup({name: "Push B"}) || PL.dayGroup({name: "Push"}) === PL.dayGroup({name: "Pull"})) bad.push("Namen");
  console.log("Gleiche Einheiten:", bad.length ? "FEHLER " + bad.join("; ") : "ok"); if (bad.length) fails++; }
// Sätze per Sprache
{ const S = require("./sprache.js"); const bad = [];
  const cases = [["80 Kilo, zehn Wiederholungen", 80, 10, null], ["100 mal 12", 100, 12, null], ["zwölf Wiederholungen mit 42,5", 42.5, 12, null],
    ["42 komma 5 Kilo acht Wiederholungen", 42.5, 8, null], ["zweiundvierzigeinhalb Kilo zehnmal", 42.5, 10, null], ["hundertzwanzig Kilo fünf Wiederholungen RIR 2", 120, 5, 2],
    ["80kg x 8", 80, 8, null], ["80 10", 80, 10, null], ["acht", null, 8, null], ["sechzig Kilo", 60, null, null], ["eine Wiederholung mit 140", 140, 1, null],
    ["zwei Wiederholungen in Reserve, 80 Kilo, 9 Wiederholungen", 80, 9, 2], ["Bankdrücken 100 Kilo 12", 100, 12, null], ["einhundertzwanzig kilo drei mal", 120, 3, null],
    ["siebenundfünfzig komma fünf kilo elf", 57.5, 11, null], ["22,5 kg 15", 22.5, 15, null]];
  for (const [t, kg, reps, rir] of cases) { const r = S.parseSet(t); if (r.kg !== kg || r.reps !== reps || r.rir !== rir) bad.push(`${t} → ${r.kg}/${r.reps}/${r.rir}`); }
  if (!S.parseSet("60 kg 10 Wdh speichern").save || S.parseSet("60 kg 10").save) bad.push("speichern");
  console.log("Sätze per Sprache:", bad.length ? "FEHLER " + bad.join("; ") : `ok (${cases.length} Sätze)`); if (bad.length) fails++; }
console.log(fails ? `\n${fails} Profile mit Problemen` : "\nAlle Profile ohne Befund");

