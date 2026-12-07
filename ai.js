/* Cans Fitness App – KI-Analyse von Mahlzeiten-Fotos
   Anbieter: Google Gemini, OpenAI (ChatGPT), Anthropic (Claude).
   Der API-Schlüssel wird nur im Browser dieses Geräts gespeichert und direkt an den gewählten Anbieter geschickt. */
(function (root) {
"use strict";

const GEMINI_FALLBACK = ["gemini-flash-lite-latest"];
const PROVIDERS = {
  gemini: {name: "Google Gemini", model: "gemini-flash-latest", keyUrl: "https://aistudio.google.com/app/apikey",
    note: "Gratis-Kontingent für den Eigengebrauch. Achtung: Im Gratis-Tarif darf Google Eingaben zur Verbesserung seiner Dienste nutzen."},
  openai: {name: "ChatGPT (OpenAI)", model: "gpt-5-mini", keyUrl: "https://platform.openai.com/api-keys",
    note: "Kostenpflichtig nach Verbrauch, ein Foto kostet meist deutlich unter 1 Cent. Ein ChatGPT-Abo ist nicht dasselbe wie API-Guthaben."},
  anthropic: {name: "Claude (Anthropic)", model: "claude-haiku-5-5", keyUrl: "https://console.anthropic.com/settings/keys",
    note: "Kostenpflichtig nach Verbrauch, ein Foto kostet meist unter 1 Cent."}
};

function prompt(hint) {
  return `Du bist Ernährungsexperte. Analysiere das Foto einer Mahlzeit.
Aufgabe:
1. Erkenne jede einzelne Komponente (z. B. Reis, Hähnchen, Soße, Gemüse, Getränk). Denke an unsichtbare Kalorien wie Öl, Butter, Dressing.
2. Schätze das Gewicht jeder Komponente in Gramm anhand sichtbarer Größenbezüge (Teller ca. 26 cm, Besteck, Hände, Verpackung).
3. Gib typische Nährwerte pro 100 g für die zubereitete Form an (deutsche Werte, z. B. Bundeslebensmittelschlüssel).
${hint ? `Angaben der Person zur Mahlzeit (haben Vorrang vor deiner Schätzung): ${hint}\n` : ""}Antworte NUR mit JSON in genau diesem Format, ohne weiteren Text:
{"items":[{"name":"Basmatireis gekocht","grams":180,"kcal_100g":130,"protein_100g":2.7,"carbs_100g":28,"fat_100g":0.3,"confidence":"mittel"}],"notes":"kurzer Hinweis auf Unsicherheiten, max. 1 Satz"}
"confidence" ist "hoch", "mittel" oder "niedrig". Namen auf Deutsch. Wenn auf dem Foto kein Essen zu sehen ist: {"items":[],"notes":"Kein Essen erkannt."}`;
}

/* Auftrag für die ChatGPT-App: übersichtliche Tabelle für dich + kopierbarer Datenblock für die App */
function promptChat(hint) {
  return `Analysiere das angehängte Foto meiner Mahlzeit für mein Ernährungstagebuch.
1. Erkenne jede Komponente (auch Öl, Butter, Soßen, Dressing) und schätze ihr Gewicht in Gramm anhand von Größenbezügen (Teller ca. 26 cm, Besteck, Verpackung).
2. Verwende typische deutsche Nährwerte pro 100 g für die zubereitete Form.
${hint ? `Meine Angaben (haben Vorrang vor deiner Schätzung): ${hint}\n` : ""}
Antworte in genau zwei Teilen:
TEIL 1: Eine übersichtliche Tabelle mit den Spalten Lebensmittel | Menge (g) | kcal | Eiweiß (g) | Kohlenhydrate (g) | Fett (g), Werte für die geschätzte Menge, letzte Zeile = Summe. Danach ein Satz zu Unsicherheiten.
TEIL 2: Ein Codeblock mit der Sprache json (damit ich ihn kopieren kann), exakt in diesem Format, Nährwerte PRO 100 g:
\`\`\`json
{"items":[{"name":"Basmatireis gekocht","grams":180,"kcal_100g":130,"protein_100g":2.7,"carbs_100g":28,"fat_100g":0.3,"confidence":"mittel"}],"notes":"kurzer Hinweis"}
\`\`\`
"confidence" ist "hoch", "mittel" oder "niedrig". Kein weiterer Text nach dem Codeblock.`;
}

/* JSON aus der Antwort holen, auch wenn sie in ``` steht oder Text drumherum hat */
function extractJSON(text) {
  if (!text) throw err("parse", "Leere Antwort");
  try { return JSON.parse(text); } catch (e) {}
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) { try { return JSON.parse(fence[1]); } catch (e) {} }
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a >= 0 && b > a) { try { return JSON.parse(text.slice(a, b + 1)); } catch (e) {} }
  throw err("parse", "Antwort war kein gültiges JSON");
}
const n = (v, max) => { const x = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(x) && x >= 0 ? Math.min(x, max) : 0; };
/* Ergebnis säubern und auf plausible Bereiche begrenzen */
function normalize(obj) {
  const items = (Array.isArray(obj && obj.items) ? obj.items : []).map(it => ({
    name: String(it.name || "Unbekannt").slice(0, 60),
    grams: Math.round(n(it.grams, 3000)),
    kcal: Math.round(n(it.kcal_100g, 900)),
    p: Math.round(n(it.protein_100g, 100) * 10) / 10,
    c: Math.round(n(it.carbs_100g, 100) * 10) / 10,
    f: Math.round(n(it.fat_100g, 100) * 10) / 10,
    conf: ["hoch", "mittel", "niedrig"].includes(it.confidence) ? it.confidence : "mittel"
  })).filter(it => it.grams > 0);
  return {items, notes: String((obj && obj.notes) || "").slice(0, 300)};
}

function err(code, message, status) { const e = new Error(message); e.code = code; e.status = status; return e; }
async function httpError(r) {
  let detail = ""; try { const j = await r.json(); detail = (j.error && (j.error.message || j.error.type)) || ""; } catch (e) {}
  if (r.status === 401 || r.status === 403) return err("auth", "API-Schlüssel ungültig oder ohne Berechtigung. " + detail, r.status);
  if (r.status === 429) return err("quota", "Limit erreicht oder kein Guthaben. " + detail, r.status);
  if (r.status === 404) return err("model", "Modell nicht gefunden. Prüfe den Modellnamen. " + detail, r.status);
  if (r.status === 503 || r.status === 529 || r.status === 500) return err("busy", "Der Anbieter ist gerade überlastet. Bitte in ein paar Minuten noch einmal versuchen.", r.status);
  return err("http", `Fehler ${r.status}. ${detail}`, r.status);
}

/* Anfrage an den Anbieter. imageB64 = JPEG ohne data:-Präfix (auch als Liste mehrerer Fotos), oder null für reinen Text. */
async function ask(cfg, text, imageB64, fetchImpl, timeoutMs) {
  const imgs = (Array.isArray(imageB64) ? imageB64 : [imageB64]).filter(Boolean);   // ein oder mehrere Fotos
  const base = fetchImpl || root.fetch.bind(root);
  const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; if (ctl) ctl.abort(); }, timeoutMs || 60000);
  const f = (url, opt) => base(url, Object.assign({}, opt, ctl ? {signal: ctl.signal} : {}));
  const model = cfg.model || PROVIDERS[cfg.provider].model;
  let r;
  try {
    if (cfg.provider === "gemini") {
      const parts = [{text}]; imgs.forEach(b => parts.push({inline_data: {mime_type: "image/jpeg", data: b}}));
      // Bei Überlastung: kurz warten und erneut versuchen, dann auf das leichtere Modell ausweichen
      const tries = [model, model, ...GEMINI_FALLBACK.filter(m => m !== model)];
      let lastErr = null;
      for (let i = 0; i < tries.length; i++) {
        if (i > 0) await new Promise(res => setTimeout(res, 1500));
        r = await f(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(tries[i])}:generateContent`, {
          method: "POST", headers: {"content-type": "application/json", "x-goog-api-key": cfg.key},
          body: JSON.stringify({contents: [{role: "user", parts}], generationConfig: {responseMimeType: "application/json", temperature: 0.2}})
        });
        if (r.ok) break;
        lastErr = await httpError(r);
        if (lastErr.code !== "busy" && !(lastErr.code === "model" && i >= 2)) throw lastErr;
      }
      if (!r.ok) throw lastErr;
      const j = await r.json();
      const t = j.candidates && j.candidates[0] && j.candidates[0].content && (j.candidates[0].content.parts || []).map(p => p.text || "").join("");
      if (!t) throw err("blocked", "Keine Antwort erhalten (evtl. vom Anbieter blockiert).");
      return t;
    }
    if (cfg.provider === "openai") {
      const content = [{type: "text", text}]; imgs.forEach(b => content.push({type: "image_url", image_url: {url: "data:image/jpeg;base64," + b, detail: "high"}}));
      r = await f("https://api.openai.com/v1/chat/completions", {
        method: "POST", headers: {"content-type": "application/json", "authorization": "Bearer " + cfg.key},
        body: JSON.stringify({model, messages: [{role: "user", content}], response_format: {type: "json_object"}})
      });
      if (!r.ok) throw await httpError(r);
      const j = await r.json();
      return j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    }
    if (cfg.provider === "anthropic") {
      const content = []; imgs.forEach(b => content.push({type: "image", source: {type: "base64", media_type: "image/jpeg", data: b}})); content.push({type: "text", text});
      r = await f("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: {"content-type": "application/json", "x-api-key": cfg.key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true"},
        body: JSON.stringify({model, max_tokens: 1500, messages: [{role: "user", content}]})
      });
      if (!r.ok) throw await httpError(r);
      const j = await r.json();
      return (j.content || []).filter(c => c.type === "text").map(c => c.text).join("");
    }
    throw err("config", "Kein Anbieter gewählt.");
  } catch (e) {
    if (e.code) throw e;
    if (timedOut) throw err("timeout", `Keine Antwort nach ${Math.round((timeoutMs || 60000) / 1000)} Sekunden. Der Anbieter ist gerade langsam oder nicht erreichbar.`);
    throw err("network", "Keine Verbindung zum Anbieter. Prüfe dein Internet.");
  } finally { clearTimeout(timer); }
}

/* Gesprochene oder getippte Beschreibung statt Foto (z. B. "einen halben Apfel und eine halbe Salami-Pizza") */
const TEXT_RULES = `1. Zerlege die Beschreibung in einzelne Lebensmittel oder Gerichte. Übernimm Mengenangaben genau ("halbe" = 50 %, "zwei Scheiben", "200 g", "ein Glas").
2. Ohne Grammangabe: nimm übliche Portionsgrößen in Deutschland (z. B. Apfel mittel 170 g, ganze Tiefkühl-Pizza 350–400 g, Brötchen 55 g, Glas 200 ml, Teller Nudeln 300 g).
3. Verwende typische deutsche Nährwerte pro 100 g für die verzehrfertige Form (z. B. Bundeslebensmittelschlüssel, übliche Herstellerangaben). Denke an Öl, Butter und Soßen, wenn das Gericht sie üblicherweise enthält.`;
function promptText(desc) {
  return `Du bist Ernährungsexperte. Schätze die Nährwerte dieser Mahlzeit-Beschreibung (diktiert, kann Tippfehler enthalten):
"${desc}"
${TEXT_RULES}
Antworte NUR mit JSON in genau diesem Format, ohne weiteren Text:
{"items":[{"name":"Apfel","grams":85,"kcal_100g":52,"protein_100g":0.3,"carbs_100g":12,"fat_100g":0.2,"confidence":"hoch"}],"notes":"kurzer Hinweis auf Unsicherheiten, max. 1 Satz"}
"grams" ist die gegessene Menge. "confidence" ist "hoch", "mittel" oder "niedrig". Namen auf Deutsch. Wenn kein Lebensmittel erkennbar ist: {"items":[],"notes":"Kein Lebensmittel erkannt."}`;
}
/* Master-Prompt für die ChatGPT-App: Tabelle zum Lesen + Datenblock zum Kopieren in die App */
function promptChatText(desc) {
  return `Schätze die Kalorien und Makros dieser Mahlzeit für mein Ernährungstagebuch:
"${desc}"
${TEXT_RULES}
Antworte in genau zwei Teilen:
TEIL 1: Eine übersichtliche Tabelle mit den Spalten Lebensmittel | Menge (g) | kcal | Eiweiß (g) | Kohlenhydrate (g) | Fett (g), Werte für die gegessene Menge, letzte Zeile = Summe. Danach ein Satz zu Unsicherheiten.
TEIL 2: Ein Codeblock mit der Sprache json (damit ich ihn kopieren kann), exakt in diesem Format, Nährwerte PRO 100 g:
\`\`\`json
{"items":[{"name":"Apfel","grams":85,"kcal_100g":52,"protein_100g":0.3,"carbs_100g":12,"fat_100g":0.2,"confidence":"hoch"}],"notes":"kurzer Hinweis"}
\`\`\`
"confidence" ist "hoch", "mittel" oder "niedrig". Kein weiterer Text nach dem Codeblock.`;
}
async function analyzeText(cfg, desc, fetchImpl) {
  const text = await ask(cfg, promptText(desc), null, fetchImpl, 45000);
  return normalize(extractJSON(text));
}

/* ---------- Trainingsgerät per Foto ----------
   Fotos vom Gerät und vom Gewichtsblock → Übung, Muskeln, Anleitung und ALLE ablesbaren Gewichtsstufen.
   Die Antwort muss aus den mitgeschickten Listen der App wählen, damit sie sicher zugeordnet werden kann. */
function machineRules(L) {
  return `Muskel-Schlüssel (für muscle und secondary): ${Object.entries(L.muscles).map(([k, v]) => k + "=" + v).join(", ")}
Bewegungsmuster (pattern): ${L.patterns.join(", ")}
Geräteart (kind): m=Maschine mit Steckgewicht, c=Kabelzug, pl=Maschine mit Hantelscheiben, bb=Langhantel, db=Kurzhantel, bw=Körpergewicht
Gerätetypen der App (equipment, id=Name): ${L.equipment.map(([k, v]) => k + "=" + v).join("; ")}
Vorhandene Übungen der App (matches, id=Name): ${L.exercises.map(([k, v]) => k + "=" + v).join("; ")}
Aufgabe:
${L.textOnly ? `1. Es gibt kein Foto. Der Nutzer beschreibt unten eine Übung (oft kurz oder umgangssprachlich, z. B. diktiert). Mach daraus eine saubere Übung: passender deutscher Name, Gerät bzw. Ausrüstung, Muskeln und Bewegungsmuster. Ist die Beschreibung mehrdeutig, wähle die übliche Studio-Variante und nenne die Annahme in notes.` : `1. Erkenne das Gerät (Hersteller, Modell oder Nummer, falls ein Schild lesbar ist) und die Übung, für die es gebaut ist.`}
2. Wenn eine vorhandene Übung der App passt, setze matches auf deren id, sonst null. Wähle equipment aus der Liste oder null.
${L.textOnly ? `3. Gewichtsstufen: Nur wenn der Nutzer sie nennt (z. B. „Block geht in 5-kg-Schritten bis 100“ oder „Kurzhanteln 2 bis 40 kg“), trag alle Werte in steps ein; sonst weights.visible false und steps []. Nicht erfinden.` : `3. Gewichtsstufen sind optional. Nur wenn ein Gewichtsblock (Steckgewicht) zu sehen ist: Lies ALLE aufgedruckten Werte von oben bis unten ab, in Einheit des Aufdrucks.
   Nicht die Stiftposition bestimmen. Zusatzgewichte (z. B. kleine 2,5-kg-Aufsteckgewichte oder ein Schiebegewicht) gehören in addons.
   Ist kein Gewichtsblock zu sehen (z. B. nur eine Hantelbank für eine Kurzhantel-Übung) oder sind die Werte nicht lesbar, setze weights.visible auf false und steps auf [] – das ist in Ordnung, nicht raten.
   Eine Bank ohne Stange mit Ablage spricht für eine Kurzhantel-Übung (kind db); berücksichtige die Zusatzangaben des Nutzers.`}
4. Schreibe eine kurze deutsche Anleitung: Einstellung am Gerät (Sitz, Polster, Griffe), 3–5 Ausführungsschritte, 2–3 typische Fehler.${machineHint(L)}`;
}
/* Zusatzangaben des Nutzers zum Foto (Übungsname, Hersteller, Griff, Höchstgewicht …) */
function machineHint(L) {
  const h = String((L && L.hint) || "").replace(/\s+/g, " ").trim().slice(0, 500);
  if (L && L.textOnly) return `\nBeschreibung des Nutzers: „${(h || "(leer)").replace(/[„“"]/g, "'")}“`;
  return h ? `\nZusatzangaben des Nutzers zu diesem Gerät: „${h.replace(/[„“"]/g, "'")}“\nNutze sie für Übung, Muskel, Name und Gewichtsstufen. Sie haben Vorrang vor deiner Vermutung, außer das Foto widerspricht eindeutig; dann erwähne das in notes.` : "";
}
const MACHINE_JSON = `{"exercise":{"name":"Latziehen am Kabelzug","matches":"latpull","muscle":"back","secondary":{"biceps":0.5},"pattern":"vpull","kind":"c","compound":true,"equipment":"latpull","device":"gym80 3020 Rückenzugmaschine","rep_min":8,"rep_max":12,"setup":"Knierolle so, dass die Oberschenkel fest anliegen.","steps":["…"],"mistakes":["…"]},"weights":{"visible":true,"unit":"kg","steps":[5,10,15],"addons":[2.5],"note":"kurzer Hinweis"},"confidence":"hoch","notes":"max. 1 Satz"}`;
function promptMachine(L) {
  return `Du bist erfahrener Fitnesstrainer. ${L.textOnly ? "Der Nutzer beschreibt eine Übung, die er ins Training aufnehmen will." : "Auf den Fotos ist ein Trainingsgerät oder eine Bank im Studio, eventuell auch ein Gewichtsblock."}
${machineRules(L)}
Antworte NUR mit JSON in genau diesem Format, ohne weiteren Text:
${MACHINE_JSON}
"confidence" ist "hoch", "mittel" oder "niedrig". Alles auf Deutsch.`;
}
/* Für die ChatGPT- oder Gemini-App: Kurzfassung für dich + kopierbarer Datenblock */
function promptChatMachine(L) {
  return `${L.textOnly ? "Erstelle aus meiner Beschreibung unten eine Übung für meine Fitness-App." : "Analysiere das angehängte Foto meines Trainingsgeräts bzw. meiner Bank (und ggf. das Foto vom Gewichtsblock) für meine Fitness-App."}
${machineRules(L)}
Antworte in genau zwei Teilen:
TEIL 1: Zwei Sätze: ${L.textOnly ? "welche Übung du angelegt hast und welche Annahmen du getroffen hast." : "welches Gerät und welche Übung, und welche Gewichtsstufen du ablesen konntest."}
TEIL 2: Ein Codeblock mit der Sprache json, exakt in diesem Format:
\`\`\`json
${MACHINE_JSON}
\`\`\`
Kein weiterer Text nach dem Codeblock.`;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function normalizeMachine(obj, L) {
  const e = (obj && obj.exercise) || {}, w = (obj && obj.weights) || {};
  const mus = L && L.muscles ? L.muscles : {}, okM = k => !L || k in mus;
  const exIds = new Set(L ? L.exercises.map(x => x[0]) : []), eqIds = new Set(L ? L.equipment.map(x => x[0]) : []), pats = new Set(L ? L.patterns : []);
  const sec = {}; Object.entries(e.secondary || {}).forEach(([k, v]) => { const n = parseFloat(String(v).replace(",", ".")); if (okM(k) && n > 0) sec[k] = clamp(Math.round(n * 10) / 10, .1, 1); });
  let rmin = parseInt(e.rep_min) || 8, rmax = parseInt(e.rep_max) || 12; rmin = clamp(rmin, 1, 30); rmax = clamp(Math.max(rmax, rmin), rmin, 40);
  const list = a => (Array.isArray(a) ? a : []).map(x => String(x).trim()).filter(Boolean).slice(0, 8).map(x => x.slice(0, 240));
  const nums = a => (Array.isArray(a) ? a : []).map(x => parseFloat(String(x).replace(",", "."))).filter(x => isFinite(x) && x > 0 && x < 1000);
  return {
    name: String(e.name || "Eigene Übung").slice(0, 60),
    matches: e.matches && (!L || exIds.has(e.matches)) ? e.matches : null,
    muscle: okM(e.muscle) && e.muscle ? e.muscle : "back", secondary: sec,
    pattern: e.pattern && (!L || pats.has(e.pattern)) ? e.pattern : "custom",
    kind: ["m", "c", "pl", "bb", "db", "bw", "kb"].includes(e.kind) ? (e.kind === "pl" ? "m" : e.kind) : "m",
    compound: !!e.compound, equipment: e.equipment && (!L || eqIds.has(e.equipment)) ? e.equipment : null,
    device: String(e.device || "").slice(0, 80), repMin: rmin, repMax: rmax,
    setup: String(e.setup || "").slice(0, 300), steps: list(e.steps), mistakes: list(e.mistakes),
    weights: {visible: w.visible !== false && nums(w.steps).length > 0, unit: w.unit === "lbs" ? "lbs" : "kg", steps: nums(w.steps), addons: nums(w.addons).filter(a => a < 50), note: String(w.note || "").slice(0, 200)},
    conf: ["hoch", "mittel", "niedrig"].includes(obj && obj.confidence) ? obj.confidence : "mittel",
    notes: String((obj && obj.notes) || "").slice(0, 300)
  };
}
async function analyzeMachine(cfg, images, L, fetchImpl) {
  const text = await ask(cfg, promptMachine(L), images, fetchImpl, 90000);
  return normalizeMachine(extractJSON(text), L);
}

async function analyzeMeal(cfg, imageB64, hint, fetchImpl) {
  const text = await ask(cfg, prompt(hint), imageB64, fetchImpl, 90000);
  return normalize(extractJSON(text));
}
async function testConnection(cfg, fetchImpl) {
  const t = await ask(cfg, 'Antworte nur mit diesem JSON: {"ok":true}', null, fetchImpl, 30000);
  const j = extractJSON(t); if (!j || j.ok !== true) throw err("parse", "Unerwartete Antwort");
  return true;
}

const API = {PROVIDERS, prompt, promptChat, promptText, promptChatText, extractJSON, normalize, ask, analyzeMeal, analyzeText, testConnection, promptMachine, promptChatMachine, normalizeMachine, analyzeMachine};
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.AI = API;
})(typeof window !== "undefined" ? window : this);
