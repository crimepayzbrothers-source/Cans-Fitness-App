/* Cans Fitness App – Mahlzeiten aus gesprochenem oder getipptem Text erkennen, ohne KI und offline.
   Beispiel: "einen halben Apfel und eine halbe Salami-Pizza" → [{Apfel, 85 g}, {Pizza Salami, 190 g}].
   Nährwerte pro 100 g sind Richtwerte für die verzehrfertige Form (typische deutsche Werte, gerundet);
   Portionsgrößen sind übliche Durchschnittswerte. Beides lässt sich vor dem Eintragen anpassen.
   Läuft im Browser (window.Sprache) und in Node (module.exports, für tests.js). */
(function (root) {
"use strict";
const lc = s => String(s || "").toLowerCase().replace(/ß/g, "ss");
const lcKeys = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [lc(k), v]));

/* Lebensmittel: "Name|weitere Namen", kcal, Eiweiß, Kohlenhydrate, Fett (je 100 g),
   Stück (g für "ein/eine X" ohne Einheit; 0 = es gibt kein natürliches Stück, dann gilt die Portion),
   Einheiten (g je Einheit; "portion" ist der Standard, wenn weder Zahl noch Einheit genannt wird) */
const RAW = [
  // Obst
  ["Apfel|äpfel", 52, .3, 12, .2, 170, {portion: 170, schnitz: 20, spalte: 20}],
  ["Banane", 93, 1.1, 20, .2, 120, {}],
  ["Birne", 55, .5, 12, .3, 170, {}],
  ["Orange|apfelsine", 47, 1, 9, .2, 150, {}],
  ["Mandarine|clementine", 46, .7, 10, .3, 70, {}],
  ["Kiwi", 61, 1, 10, .6, 75, {}],
  ["Pfirsich|nektarine", 42, .8, 9, .2, 130, {}],
  ["Pflaume|zwetschge", 47, .6, 10, .2, 35, {handvoll: 100}],
  ["Weintrauben|trauben", 70, .7, 16, .3, 0, {portion: 125, handvoll: 80, traube: 5}],
  ["Erdbeeren|erdbeere", 32, .8, 6, .4, 15, {portion: 150, handvoll: 100, schale: 250}],
  ["Heidelbeeren|blaubeeren", 42, .6, 7, .6, 0, {portion: 125, handvoll: 80, schale: 125}],
  ["Himbeeren", 36, 1.3, 5, .3, 0, {portion: 125, handvoll: 80, schale: 125}],
  ["Ananas", 55, .5, 12, .2, 0, {portion: 150, scheibe: 80, stück: 30}],
  ["Mango", 60, .8, 13, .4, 300, {scheibe: 50, stück: 40}],
  ["Wassermelone|melone", 30, .6, 7, .2, 0, {portion: 250, scheibe: 300, stück: 150}],
  ["Avocado", 160, 2, 2, 15, 140, {}],
  ["Datteln|dattel", 280, 2, 65, .5, 8, {handvoll: 50}],
  ["Rosinen", 300, 3, 70, .5, 0, {portion: 30, handvoll: 30, el: 10}],
  // Gemüse und Salat
  ["Tomate", 18, 1, 3, .2, 100, {}],
  ["Gurke|salatgurke", 12, .6, 2, .1, 400, {scheibe: 10, portion: 100}],
  ["Paprika", 30, 1, 5, .3, 150, {}],
  ["Karotte|möhre|mohrrübe", 36, .8, 7, .2, 80, {}],
  ["Brokkoli", 35, 3, 3, .4, 0, {portion: 200, röschen: 20}],
  ["Salat|blattsalat|gemischter salat", 15, 1.2, 2, .2, 0, {portion: 100, schüssel: 150, teller: 150}],
  ["Gemüse|gemischtes gemüse|pfannengemüse", 40, 2, 6, .5, 0, {portion: 200}],
  ["Mais", 90, 3, 16, 1.2, 0, {portion: 100, dose: 285, el: 15}],
  ["Champignons|pilze", 22, 3, 1, .3, 0, {portion: 150}],
  // Brot und Frühstück
  ["Brötchen|semmel|weizenbrötchen", 270, 9, 55, 1.5, 55, {}],
  ["Vollkornbrötchen|körnerbrötchen", 240, 9, 45, 3, 65, {}],
  ["Brezel|laugenbrezel|breze", 270, 8, 55, 2, 85, {}],
  ["Laugenstange", 270, 8, 55, 2, 90, {}],
  ["Croissant", 410, 8, 45, 21, 60, {}],
  ["Toast|toastbrot|sandwichtoast", 260, 8, 48, 3.5, 25, {scheibe: 25}],
  ["Vollkornbrot|schwarzbrot", 215, 7, 38, 1.5, 0, {scheibe: 50, portion: 50}],
  ["Brot|mischbrot|graubrot", 230, 7, 45, 1.5, 0, {scheibe: 45, portion: 45}],
  ["Knäckebrot", 340, 10, 65, 2, 0, {scheibe: 10, portion: 20}],
  ["Butter", 740, .7, .6, 83, 0, {portion: 10, tl: 5, el: 12, scheibe: 8}],
  ["Margarine", 720, .2, .4, 80, 0, {portion: 10, tl: 5, el: 12}],
  ["Nutella|nuss-nougat-creme|nougatcreme", 540, 6, 57, 31, 0, {portion: 15, tl: 7, el: 15}],
  ["Honig", 310, .4, 76, 0, 0, {portion: 10, tl: 8, el: 20}],
  ["Marmelade|konfitüre", 250, .4, 60, .1, 0, {portion: 15, tl: 8, el: 20}],
  ["Müsli", 370, 10, 62, 7, 0, {portion: 60, schüssel: 60, el: 10}],
  ["Cornflakes", 375, 7, 84, 1, 0, {portion: 40, schüssel: 40}],
  ["Porridge|haferbrei", 95, 3.5, 15, 2, 0, {portion: 300, schüssel: 300}],
  // Milchprodukte und Eier
  ["Ei|eier|gekochtes ei", 155, 13, 1, 11, 55, {}],
  ["Spiegelei", 195, 13, 1, 15, 60, {}],
  ["Rührei", 150, 10, 1.5, 11, 0, {portion: 120}],
  ["Omelett|omelette", 155, 10, 1, 12, 0, {portion: 150}],
  ["Joghurt|naturjoghurt", 65, 3.5, 4.5, 3.5, 0, {portion: 150, becher: 150, el: 20}],
  ["Fruchtjoghurt", 95, 3.5, 14, 2.5, 0, {portion: 150, becher: 150}],
  ["Griechischer Joghurt", 120, 4, 4, 10, 0, {portion: 150, becher: 150, el: 30}],
  ["Skyr", 63, 11, 4, .2, 0, {portion: 150, becher: 450, el: 30}],
  ["Magerquark|quark", 67, 12, 4, .3, 0, {portion: 250, becher: 250, packung: 500, el: 30}],
  ["Hüttenkäse|körniger frischkäse", 100, 12, 3, 4.5, 0, {portion: 200, becher: 200}],
  ["Gouda|käse|scheibe käse", 360, 25, 0, 28, 0, {scheibe: 25, portion: 30, stück: 30}],
  ["Mozzarella", 250, 18, 1, 19, 125, {kugel: 125, scheibe: 20}],
  ["Feta|schafskäse", 270, 17, 0, 22, 0, {portion: 50, packung: 200, stück: 50}],
  ["Parmesan", 400, 33, 0, 29, 0, {portion: 10, el: 8, tl: 3}],
  ["Frischkäse", 250, 6, 3, 24, 0, {portion: 30, el: 20, tl: 8}],
  ["Milch", 47, 3.4, 4.8, 1.5, 0, {portion: 200, glas: 200, tasse: 150, becher: 250, schluck: 30}],
  ["Vollmilch", 64, 3.3, 4.8, 3.5, 0, {portion: 200, glas: 200, tasse: 150}],
  ["Hafermilch|haferdrink", 45, 1, 7, 1.5, 0, {portion: 200, glas: 200, tasse: 150}],
  ["Kakao|kakaogetränk", 80, 3.5, 11, 2, 0, {portion: 250, glas: 250, tasse: 250, becher: 250}],
  // Fleisch, Fisch, Wurst
  ["Hähnchenbrust|hühnchenbrust|hähnchen|hühnchen", 150, 31, 0, 3, 150, {portion: 150, scheibe: 20}],
  ["Schnitzel|wiener schnitzel|schweineschnitzel", 230, 18, 12, 12, 180, {}],
  ["Steak|rindersteak|rumpsteak", 190, 28, 0, 9, 200, {}],
  ["Frikadelle|bulette|fleischpflanzerl", 250, 15, 8, 18, 80, {}],
  ["Hackfleisch|hack", 250, 20, 0, 19, 0, {portion: 125}],
  ["Bratwurst|rostbratwurst", 300, 13, 1, 27, 100, {}],
  ["Wiener Würstchen|wiener|würstchen|bockwurst", 260, 13, 1, 23, 60, {paar: 120}],
  ["Currywurst", 220, 9, 8, 17, 0, {portion: 200, teller: 200}],
  ["Leberkäse|fleischkäse", 290, 12, 1, 27, 0, {scheibe: 100, portion: 100}],
  ["Leberkäsbrötchen|fleischkäsbrötchen", 280, 11, 25, 15, 180, {}],
  ["Salami", 380, 22, 1, 32, 0, {scheibe: 10, portion: 30}],
  ["Schinken|kochschinken|gekochter schinken", 110, 20, 1, 3, 0, {scheibe: 20, portion: 40}],
  ["Putenbrust|putenaufschnitt|geflügelaufschnitt", 100, 21, 1, 1.5, 0, {scheibe: 15, portion: 40}],
  ["Lachs|lachsfilet", 210, 22, 0, 13, 125, {portion: 125}],
  ["Thunfisch", 110, 25, 0, 1, 0, {dose: 150, portion: 100}],
  ["Fischstäbchen", 190, 12, 16, 8, 30, {portion: 150}],
  ["Gyros", 220, 18, 2, 16, 0, {portion: 250, teller: 300}],
  // Beilagen und Gerichte
  ["Reis|gekochter reis", 130, 2.7, 28, .3, 0, {portion: 200, teller: 250, schüssel: 250, el: 20}],
  ["Nudeln|pasta|spaghetti|penne|gekochte nudeln", 150, 5, 30, 1, 0, {portion: 250, teller: 300, schüssel: 300}],
  ["Spaghetti Bolognese|nudeln mit bolognese|pasta bolognese", 140, 7, 17, 5, 0, {portion: 400, teller: 400}],
  ["Spaghetti Carbonara|pasta carbonara|carbonara", 190, 8, 20, 9, 0, {portion: 350, teller: 350}],
  ["Lasagne", 160, 8, 12, 9, 0, {portion: 350, stück: 350, teller: 350}],
  ["Kartoffeln|kartoffel|salzkartoffeln|pellkartoffeln", 72, 2, 15, .1, 80, {portion: 250}],
  ["Bratkartoffeln", 150, 2.5, 18, 7, 0, {portion: 200, teller: 250}],
  ["Kartoffelpüree|püree|kartoffelbrei", 90, 2, 13, 3.5, 0, {portion: 200}],
  ["Kartoffelsalat", 140, 2, 14, 8, 0, {portion: 200, schüssel: 250}],
  ["Pommes|pommes frites|fritten", 290, 3.4, 36, 15, 0, {portion: 150, tüte: 150, schale: 150}],
  ["Pizza Salami|salami pizza|salamipizza|pizza mit salami", 260, 11, 28, 11, 380, {stück: 95, ecke: 95}],
  ["Pizza Margherita|margherita|margarita pizza|pizza margarita", 230, 9, 30, 8, 350, {stück: 90, ecke: 90}],
  ["Pizza Thunfisch|pizza tonno|thunfisch pizza|thunfischpizza", 235, 12, 28, 8, 370, {stück: 90, ecke: 90}],
  ["Pizza|pizza funghi|pizza schinken", 245, 10, 29, 9, 370, {stück: 90, ecke: 90}],
  ["Döner|döner kebab|dönerkebab", 200, 11, 20, 9, 350, {}],
  ["Dürüm|dürüm döner|yufka", 210, 11, 22, 9, 400, {}],
  ["Lahmacun|türkische pizza", 210, 9, 30, 6, 180, {}],
  ["Falafel", 330, 13, 30, 18, 20, {portion: 120}],
  ["Burger|hamburger", 250, 13, 25, 11, 220, {}],
  ["Cheeseburger", 260, 14, 24, 12, 120, {}],
  ["Chicken Nuggets|nuggets|chicken nugget", 260, 15, 16, 15, 18, {portion: 108, packung: 162}],
  ["Wrap", 220, 10, 25, 9, 250, {}],
  ["Sandwich|belegtes brötchen", 240, 10, 30, 9, 150, {}],
  ["Sushi|maki", 150, 5, 28, 2, 30, {portion: 240, rolle: 180}],
  ["Linsensuppe|eintopf", 80, 5, 10, 2, 0, {portion: 350, teller: 350, schüssel: 350}],
  ["Suppe|tomatensuppe|gemüsesuppe", 50, 1.5, 7, 2, 0, {portion: 300, teller: 300, schüssel: 300, tasse: 250}],
  ["Rinderhack|rinderhackfleisch", 121, 21, 0, 5, 0, {portion: 125}],
  // Süßes und Snacks
  ["Schokolade|vollmilchschokolade", 535, 7, 57, 30, 6, {rippe: 6, riegel: 25, tafel: 100, portion: 25, reihe: 17}],
  ["Zartbitterschokolade|dunkle schokolade", 550, 8, 35, 40, 6, {rippe: 6, tafel: 100, portion: 25}],
  ["Schokoriegel|snickers|mars|twix", 480, 6, 60, 23, 50, {riegel: 50}],
  ["Gummibärchen|gummibären|fruchtgummi", 340, 7, 77, 0, 2, {handvoll: 30, tüte: 200, portion: 30}],
  ["Chips|kartoffelchips", 540, 6, 50, 34, 0, {portion: 30, handvoll: 25, tüte: 175, schüssel: 50}],
  ["Kekse|keks|butterkekse", 480, 7, 70, 18, 10, {packung: 200, portion: 30}],
  ["Kuchen|rührkuchen|marmorkuchen", 390, 6, 50, 18, 80, {stück: 80}],
  ["Käsekuchen", 230, 7, 23, 12, 130, {stück: 130}],
  ["Apfelkuchen|apfelstrudel", 250, 3, 33, 12, 120, {stück: 120}],
  ["Eis|speiseeis|eiscreme", 200, 3.5, 25, 10, 0, {kugel: 60, portion: 120, becher: 150}],
  ["Berliner|krapfen|pfannkuchen", 380, 6, 48, 18, 70, {}],
  ["Donut", 420, 5, 50, 22, 60, {}],
  ["Muffin", 400, 5, 50, 20, 90, {}],
  ["Proteinriegel|eiweißriegel", 360, 33, 35, 12, 50, {riegel: 50}],
  ["Nüsse|nussmischung|studentenfutter", 600, 18, 20, 50, 0, {handvoll: 25, portion: 30}],
  ["Mandeln", 600, 22, 7, 52, 0, {handvoll: 25, portion: 30}],
  ["Erdnüsse", 590, 25, 12, 49, 0, {handvoll: 30, portion: 30}],
  ["Popcorn", 450, 7, 60, 20, 0, {portion: 50, tüte: 90, schüssel: 50}],
  ["Reiswaffel|reiswaffeln", 380, 8, 80, 3, 8, {}],
  // Getränke
  ["Wasser|mineralwasser|leitungswasser|sprudel", 0, 0, 0, 0, 0, {portion: 250, glas: 250, flasche: 500, liter: 1000}],
  ["Espresso|doppelter espresso", 2, .1, 0, 0, 30, {tasse: 30}],
  ["Kaffee|kaffee schwarz|filterkaffee", 2, .1, 0, 0, 0, {portion: 200, tasse: 200, becher: 300}],
  ["Kaffee mit Milch|milchkaffee", 25, 1.5, 2, 1, 0, {portion: 250, tasse: 250, becher: 300}],
  ["Cappuccino", 45, 2.5, 3.5, 2.3, 0, {portion: 200, tasse: 200}],
  ["Latte Macchiato|latte", 50, 3, 4.5, 2, 0, {portion: 300, glas: 300}],
  ["Tee|früchtetee|grüner tee", 1, 0, .2, 0, 0, {portion: 250, tasse: 250, becher: 300}],
  ["Orangensaft|o-saft", 45, .7, 9, .2, 0, {portion: 200, glas: 200, flasche: 1000}],
  ["Apfelsaft", 46, .1, 11, .1, 0, {portion: 200, glas: 200}],
  ["Apfelschorle|schorle", 24, 0, 5.5, 0, 0, {portion: 300, glas: 300, flasche: 500}],
  ["Cola|coca cola", 42, 0, 10.6, 0, 0, {portion: 330, glas: 250, dose: 330, flasche: 500}],
  ["Cola Zero|cola light|coke zero", .3, 0, 0, 0, 0, {portion: 330, glas: 250, dose: 330, flasche: 500}],
  ["Limonade|limo|fanta|sprite", 40, 0, 10, 0, 0, {portion: 330, glas: 250, dose: 330, flasche: 500}],
  ["Energy Drink|energydrink|red bull", 45, 0, 11, 0, 0, {portion: 250, dose: 250}],
  ["Bier|pils|helles", 43, .5, 3, 0, 0, {portion: 500, flasche: 500, glas: 300, dose: 500, halbe: 500, maß: 1000}],
  ["Alkoholfreies Bier", 25, .4, 5, 0, 0, {portion: 500, flasche: 500, glas: 300}],
  ["Wein|rotwein|weißwein", 83, .1, 2.6, 0, 0, {portion: 200, glas: 200, flasche: 750}],
  ["Proteinshake|eiweißshake|shake", 120, 24, 3, 1.5, 0, {portion: 300, glas: 300, becher: 300}],
  ["Smoothie", 55, .7, 12, .3, 0, {portion: 250, glas: 250, flasche: 250}],
  // Sonstiges
  ["Haferflocken", 372, 13.5, 58.7, 7, 0, {portion: 50, el: 10, schüssel: 60}],
  ["Whey|whey protein|proteinpulver|eiweißpulver", 380, 78, 7, 5, 0, {portion: 30, messlöffel: 30, scoop: 30}],
  ["Erdnussbutter", 600, 25, 15, 48, 0, {portion: 15, el: 15, tl: 6}],
  ["Olivenöl|öl|rapsöl", 884, 0, 0, 100, 0, {portion: 10, el: 10, tl: 4, schuss: 5}],
  ["Ketchup", 110, 1.5, 24, .2, 0, {portion: 20, el: 15, tl: 5}],
  ["Mayonnaise|mayo", 680, 1, 2, 75, 0, {portion: 15, el: 15, tl: 5}],
  ["Zucker", 400, 0, 100, 0, 0, {portion: 5, tl: 4, el: 12, stück: 3}],
];

/* Einheiten: gesprochene Formen → Schlüssel; Ersatzgröße, wenn ein Lebensmittel die Einheit nicht selbst kennt */
const UNIT_WORDS = {
  stück: ["stück", "stücke", "stückchen", "teil"], scheibe: ["scheibe", "scheiben", "scheibchen"], glas: ["glas", "gläser", "gläschen"],
  tasse: ["tasse", "tassen"], becher: ["becher"], el: ["esslöffel", "el", "löffel"], tl: ["teelöffel", "tl"], handvoll: ["handvoll", "hand voll"],
  portion: ["portion", "portionen"], teller: ["teller"], schüssel: ["schüssel", "schüsseln", "schale", "schalen"], dose: ["dose", "dosen"],
  flasche: ["flasche", "flaschen"], riegel: ["riegel"], kugel: ["kugel", "kugeln"], tafel: ["tafel", "tafeln"], tüte: ["tüte", "tüten"],
  packung: ["packung", "packungen", "päckchen", "pack"], ecke: ["ecke", "ecken"], rippe: ["rippe", "rippen"], reihe: ["reihe", "reihen"],
  messlöffel: ["messlöffel"], scoop: ["scoop", "scoops"], schluck: ["schluck"], schuss: ["schuss", "spritzer"], rolle: ["rolle", "rollen"],
  schnitz: ["schnitz", "schnitze"], spalte: ["spalte", "spalten"], röschen: ["röschen"], paar: ["paar"], maß: ["maß"], liter: ["liter", "l"],
};
const UNIT_FALLBACK = lcKeys({stück: 100, scheibe: 30, glas: 200, tasse: 200, becher: 150, el: 15, tl: 5, handvoll: 30, portion: 150, teller: 300,
  schüssel: 250, dose: 330, flasche: 500, riegel: 50, kugel: 60, tafel: 100, tüte: 150, packung: 200, ecke: 90, rippe: 6, reihe: 17,
  messlöffel: 30, scoop: 30, schluck: 30, schuss: 10, rolle: 180, schnitz: 20, spalte: 20, röschen: 20, paar: 2, maß: 1000, liter: 1000});

const NUM_WORDS = lcKeys({ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8,
  neun: 9, zehn: 10, elf: 11, zwölf: 12, fünfzehn: 15, zwanzig: 20, dreißig: 30, vierzig: 40, fünfzig: 50, hundert: 100,
  anderthalb: 1.5, eineinhalb: 1.5, zweieinhalb: 2.5, dreieinhalb: 3.5,  einige: 3, mehrere: 3, doppelte: 2, doppelten: 2, doppelter: 2});
const FRACTIONS = lcKeys({halb: .5, halbe: .5, halben: .5, halber: .5, halbes: .5, hälfte: .5, viertel: .25, dreiviertel: .75, drittel: 1 / 3, zweidrittel: 2 / 3});

const norm = s => lc(s).replace(/[-–/]/g, " ").replace(/[^\p{L}\p{N}\s.,%]/gu, " ").replace(/\s+/g, " ").trim();

const FOODS = RAW.map(([names, kcal, p, c, f, piece, units], i) => {
  const all = names.split("|"), aliases = all.map(norm);
  // Mehrzahl- und Fallformen ergänzen (Apfel → äpfel/apfels, Brötchen bleibt, Banane → bananen, Ei → eier)
  const forms = new Map();   // Form → Gewicht (echte Bezeichnung zählt mehr als eine erzeugte Mehrzahlform)
  aliases.forEach(a => { forms.set(a, 1); if (!forms.has(a.replace(/ /g, ""))) forms.set(a.replace(/ /g, ""), 1); ["n", "en", "e", "s", "er", "es"].forEach(x => { if (!forms.has(a + x)) forms.set(a + x, 0); }); });
  return {id: "v" + i, name: all[0], kcal, p, c, f, piece, units: lcKeys(Object.assign({portion: piece || 150}, units)), forms: [...forms.keys()].sort((a, b) => b.length - a.length), real: forms};
});

function unitOf(word) { word = lc(word); for (const [k, ws] of Object.entries(UNIT_WORDS)) if (ws.map(lc).includes(word)) return lc(k); return null; }

/* Ein Textteil → Menge + Lebensmittel. Gibt {food, grams, how} oder {unknown} zurück. */
function parsePart(text) {
  const raw = norm(text); if (!raw) return null;
  let words = raw.split(" ");
  // Mengenangabe in Gramm/Milliliter/Liter ("200 g", "0,5 l", "300 ml")
  let grams = null, m;
  const t = words.join(" ");
  if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*(kg|kilo|g|gr|gramm|ml|milliliter|cl|l|liter)\b/))) {
    const v = parseFloat(m[1].replace(",", ".")), u = m[2];
    grams = u === "kg" || u === "kilo" || u === "l" || u === "liter" ? v * 1000 : u === "cl" ? v * 10 : v;
    words = t.replace(m[0], " ").trim().split(/\s+/);
  }
  // Zahl und Bruch ("eine halbe", "zwei", "1,5", "drei viertel", "½")
  let count = null, frac = 1, unit = null, size = ""; const rest = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w) continue;
    if (/^\d+(?:[.,]\d+)?$/.test(w)) { count = (count || 0) + parseFloat(w.replace(",", ".")); continue; }
    if (w === "½") { frac *= .5; continue; }
    if (w === "ein" && words[i + 1] === "paar" && !/^(würstchen|wiener|wienerle|bockwurst|weisswürste|weisswurst)/.test(words[i + 2] || "")) { count = 3; i++; continue; }
    if (/^(gross|grosse|grossen|grosser|grosses|riesige|riesigen|riesiger|riesiges)$/.test(w)) { frac *= w.startsWith("ries") ? 1.6 : 1.3; size = w.startsWith("ries") ? " (riesig)" : " (groß)"; continue; }
    if (/^(klein|kleine|kleinen|kleiner|kleines)$/.test(w)) { frac *= .7; size = " (klein)"; continue; }
    if (w in FRACTIONS) { frac *= FRACTIONS[w]; continue; }
    if (w in NUM_WORDS) { count = (count == null ? 0 : count) + NUM_WORDS[w]; continue; }
    const u = unitOf(w) || (w === "hand" && words[i + 1] === "voll" ? (i++, "handvoll") : null);
    if (u && !unit) { unit = u; continue; }
    if (["von", "vom", "der", "die", "das", "den", "dem", "des", "etwa", "ca", "circa", "ungefähr", "so", "noch", "gegessen", "getrunken", "hatte", "habe", "ich", "heute", "zum", "frühstück", "mittag", "abend", "abendessen", "mittagessen", "snack"].includes(w)) continue;
    rest.push(w);
  }
  if (count != null && count === 0) count = null;
  const phrase = rest.join(" ");
  if (!phrase) return {unknown: text.trim()};
  // Lebensmittel: längste passende Bezeichnung gewinnt ("pizza salami" vor "pizza", "griechischer joghurt" vor "joghurt")
  let best = null;
  for (const fd of FOODS) for (const fm of fd.forms) {
    const re = new RegExp("(^| )" + fm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "( |$)");
    if (re.test(phrase) || phrase.replace(/ /g, "") === fm) { const sc = fm.length + fd.real.get(fm) * .5; if (!best || sc > best.sc) best = {fd, sc}; break; }
  }
  if (!best) return {unknown: text.trim()};
  const fd = best.fd;
  let how;
  if (grams == null) {
    const sz = size ? (size.includes("klein") ? .7 : size.includes("riesig") ? 1.6 : 1.3) : 1;
    const n = (count == null ? 1 : count) * frac / sz;
    let per;
    if (unit === "paar") { per = (fd.piece || UNIT_FALLBACK.stück) * 2; how = `${fmtN(n)} Paar`; }
    else if (unit) { per = fd.units[unit] || (unit === "stück" && fd.piece) || UNIT_FALLBACK[unit]; how = `${fmtN(n)} ${unitLabel(unit, n)}`; }
    else if (fd.piece) { per = fd.piece; how = n === 1 ? "1 Stück" : `${fmtN(n)} Stück`; }
    else { per = fd.units.portion; how = n === 1 ? "1 Portion" : `${fmtN(n)} Portionen`; }
    grams = n * per * sz; how += size;
  } else how = `${fmtN(grams)} g`;
  grams = Math.max(1, Math.round(grams));
  return {food: fd, grams, how};
}
const fmtN = n => (Math.round(n * 100) / 100).toString().replace(".", ",");
const LBL = {stück: "Stück", scheibe: "Scheibe", glas: "Glas", tasse: "Tasse", becher: "Becher", el: "EL", tl: "TL", handvoll: "Handvoll", portion: "Portion",
  teller: "Teller", schüssel: "Schüssel", dose: "Dose", flasche: "Flasche", riegel: "Riegel", kugel: "Kugel", tafel: "Tafel", tüte: "Tüte", packung: "Packung",
  ecke: "Stück", rippe: "Rippe", reihe: "Reihe", messlöffel: "Messlöffel", scoop: "Messlöffel", schluck: "Schluck", schuss: "Schuss", rolle: "Rolle",
  schnitz: "Schnitz", spalte: "Spalte", röschen: "Röschen", maß: "Maß", liter: "Liter"};
function unitLabel(u, n) { const l = lcKeys(LBL)[u] || u; if (n <= 1) return l; return ({Scheibe: "Scheiben", Tasse: "Tassen", Portion: "Portionen", Flasche: "Flaschen", Kugel: "Kugeln", Dose: "Dosen", Tafel: "Tafeln", Tüte: "Tüten", Packung: "Packungen", Rippe: "Rippen", Reihe: "Reihen", Schüssel: "Schüsseln", Rolle: "Rollen", Spalte: "Spalten", Gläser: "Gläser", Glas: "Gläser"})[l] || l; }

/* Ganzer Text → Teile. Getrennt wird an "und", Komma, "sowie", "plus", "dazu", "danach", "außerdem";
   "mit" trennt nur, wenn der Teil mit "mit" nicht selbst ein bekanntes Gericht ist ("Brötchen mit Butter" → 2, "Pizza mit Salami" → 1). */
function splitParts(text) {
  // Originalschreibweise behalten (für "Nicht erkannt"); getrennt wird ohne Rücksicht auf Groß-/Kleinschreibung
  const t = String(text || "").replace(/[;\n]+/g, ",");
  const parts = t.split(/\s*(?:(?<!\d),|,(?!\d)|\bund\b|\bsowie\b|\bplus\b|\bdazu\b|\bdanach\b|\bausserdem\b|außerdem\b|\bnoch\b(?= (?:ein|eine|einen|zwei|drei|\d)))\s*/i).map(s => s.trim()).filter(Boolean);
  const out = [];
  for (const p of parts) {
    if (/\bmit\b/i.test(p)) {
      const whole = parsePart(p);
      if (whole && whole.food && FOODS.some(fd => fd.forms.some(fm => fm.includes(" mit ")) && whole.food === fd)) { out.push(p); continue; }
      const [a, ...b] = p.split(/\bmit\b/i);
      out.push(a.trim()); if (b.join(" mit ").trim()) out.push(b.join(" mit ").trim());
    } else out.push(p);
  }
  return out.filter(Boolean);
}

/* Hauptfunktion: Text → {items:[{name, grams, kcal, p, c, f, conf, how, said}], unknown:[Text]} (Nährwerte je 100 g) */
function parseMeal(text) {
  const items = [], unknown = [];
  for (const part of splitParts(text)) {
    const r = parsePart(part); if (!r) continue;
    if (r.unknown) { unknown.push(r.unknown); continue; }
    const fd = r.food;
    items.push({name: fd.name, grams: r.grams, kcal: fd.kcal, p: fd.p, c: fd.c, f: fd.f, conf: "mittel", how: r.how, said: part, src: "voice"});
  }
  return {items, unknown};
}


/* ---------- Sätze per Sprache: „80 Kilo, zehn Wiederholungen“, „100 mal 12“, „12 Wdh. mit 42,5“, „RIR 2“ ---------- */
const N_UNIT = {null: 0, ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, "fünf": 5, sechs: 6, sieben: 7, acht: 8, neun: 9};
const N_TEEN = {zehn: 10, elf: 11, "zwölf": 12, dreizehn: 13, vierzehn: 14, "fünfzehn": 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19};
const N_TENS = {zwanzig: 20, "dreissig": 30, "dreißig": 30, vierzig: 40, "fünfzig": 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90};
function below100(w) {
  if (w === "") return 0;
  if (w in N_UNIT) return N_UNIT[w]; if (w in N_TEEN) return N_TEEN[w]; if (w in N_TENS) return N_TENS[w];
  const i = w.indexOf("und"); if (i > 0) { const a = N_UNIT[w.slice(0, i) === "eins" ? "ein" : w.slice(0, i)], b = N_TENS[w.slice(i + 3)]; if (a && b) return a + b; }
  return null;
}
/* Ein Zahlwort (0–999, auch „zweiundvierzigeinhalb“, „eineinhalb“) → Zahl oder null */
function wordNum(word) {
  let w = lc(word), half = 0;
  if (w === "anderthalb") return 1.5; if (w === "halb" || w === "einhalb") return null;
  if (w.endsWith("einhalb")) { half = .5; w = w.slice(0, -7); if (w === "") return null; }
  let v;
  const h = w.indexOf("hundert");
  if (h >= 0) { const pre = w.slice(0, h), post = w.slice(h + 7).replace(/^und/, ""); const a = pre === "" ? 1 : N_UNIT[pre === "eins" ? "ein" : pre]; const b = below100(post); if (!a || b == null) return null; v = a * 100 + b; }
  else { v = below100(w); if (v == null && w === "ein") v = 1; }
  if (v == null) return null; return v + half;
}
const KG_W = ["kg", "kilo", "kilos", "kilogramm", "kilogram"], REP_W = ["wiederholungen", "wiederholung", "wdh", "wh", "reps", "rep", "wiederholer"], RIR_W = ["rir", "reserve", "im tank"];
/* Text → {kg, reps, rir, save, text} (Felder null, wenn nicht genannt) */
function parseSet(text) {
  let s = lc(text).replace(/(\d)\s*[,.]\s*(\d)/g, "$1.$2").replace(/(\d)([a-zäöü])/g, "$1 $2").replace(/([a-zäöü])(\d)/g, "$1 $2")
    .replace(/[×*]/g, " x ").replace(/[^\p{L}\p{N}.\s]/gu, " ").replace(/\.(?!\d)/g, " ").replace(/\s+/g, " ").trim();
  const raw = s.split(" ").filter(Boolean), T = [];
  for (const w of raw) {
    if (/^\d+(\.\d+)?$/.test(w)) { T.push({n: parseFloat(w)}); continue; }
    if (w.length > 3 && w.endsWith("mal") && wordNum(w.slice(0, -3)) != null) { T.push({n: wordNum(w.slice(0, -3))}, {w: "mal"}); continue; }
    const n = wordNum(w); if (n != null) { T.push(["ein", "eine", "einen"].includes(w) ? {n, weak: true} : {n}); continue; }
    if ((w === "einhalb" || w === "halb") && T.length && T[T.length - 1].n != null) { T[T.length - 1].n += .5; continue; }
    if (w === "komma" && T.length && T[T.length - 1].n != null) { T.push({w: "komma"}); continue; }
    T.push({w});
  }
  // „42 komma 5“ zusammenführen
  for (let i = T.length - 2; i > 0; i--) if (T[i].w === "komma" && T[i - 1].n != null && T[i + 1] && T[i + 1].n != null) { T[i - 1].n = parseFloat(T[i - 1].n + "." + String(T[i + 1].n).replace(".", "")); T.splice(i, 2); }
  const out = {kg: null, reps: null, rir: null, save: /\b(speichern|erledigt|fertig|gespeichert|eintragen)\b/.test(s), text: String(text || "").trim()};
  const word = i => T[i] && T[i].w, used = new Set();
  for (let i = 0; i < T.length; i++) {
    if (T[i].n == null) continue; const nx = word(i + 1), pv = word(i - 1), n = T[i].n;
    if (pv === "rir" || nx === "rir" || nx === "reserve" || (nx === "im" && word(i + 2) === "tank") || (nx === "in" && word(i + 2) === "reserve") || (REP_W.includes(nx) && ((word(i + 2) === "in" && word(i + 3) === "reserve") || (word(i + 2) === "im" && word(i + 3) === "tank")))) { if (out.rir == null && n <= 10) out.rir = Math.round(n); used.add(i); continue; }
    if (KG_W.includes(nx) || (!T[i].weak && (pv === "gewicht" || pv === "mit" && out.kg == null && !REP_W.includes(nx)))) { if (out.kg == null) out.kg = n; used.add(i); continue; }
    if (REP_W.includes(nx) || (nx === "mal" && !(T[i + 2] && T[i + 2].n != null))) { if (out.reps == null) out.reps = Math.round(n); used.add(i); continue; }
    if ((nx === "x" || nx === "mal") && T[i + 2] && T[i + 2].n != null) { if (out.kg == null) out.kg = n; if (out.reps == null) out.reps = Math.round(T[i + 2].n); used.add(i); used.add(i + 2); i += 2; continue; }
  }
  const bare = T.map((t, i) => t.n != null && !t.weak && !used.has(i) ? t.n : null).filter(x => x != null);
  for (const n of bare) {
    if (out.kg == null && out.reps == null && bare.length >= 2) { out.kg = n; continue; }
    if (out.kg != null && out.reps == null) { out.reps = Math.round(n); continue; }
    if (out.reps != null && out.kg == null) { out.kg = n; continue; }
    if (out.kg == null && out.reps == null) { if (n > 30 || n % 1) out.kg = n; else out.reps = n; }
  }
  if (out.reps != null && (out.reps < 0 || out.reps > 200)) out.reps = null;
  if (out.kg != null && (out.kg < 0 || out.kg > 1000)) out.kg = null;
  return out;
}

const API = {FOODS, parseMeal, parsePart, splitParts, parseSet, wordNum};
if (typeof module !== "undefined" && module.exports) module.exports = API; else root.Sprache = API;
})(typeof window !== "undefined" ? window : this);
