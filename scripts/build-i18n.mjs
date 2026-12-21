// Builds data/i18n/fi.json — Finnish translations of all human-readable content data.
// Uses the public Google translate web endpoint only at BUILD time; the game stays fully offline at runtime.
// Usage: node scripts/build-i18n.mjs
// Set SKIP_TRANSLATE=1 to rebuild the overlay structure with existing translations where available? (not used; full rebuild)

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DATA = join(ROOT, 'data');
const OUT = join(DATA, 'i18n', 'fi.json');
const read = (rel) => JSON.parse(readFileSync(join(DATA, rel), 'utf8'));

const raw = {
  roles: read('roles.json').roles,
  planets: read('planets.json').planets,
  documentation: read('documentation.json'),
  cosmetics: read('cosmetics.json').items,
  campaign: read('campaign.json'),
  quiz: read('quiz.json'),
  glossary: read('glossary.json').terms,
  extensions: read('extensions.json').modules
};
const index = read('cases/index.json');
raw.clients = index.files.map((f) => read(`cases/${f}`));

function pronounFi(p, name) {
  const s = String(p || '').toLowerCase();
  if (s.includes('they') || s.includes('&') || String(name || '').includes('&')) return 'he';
  return 'hän';
}

// 1) Build overlay skeleton with English strings
const overlay = {
  roles: {}, planets: {}, documentation: { categories: {}, sections: {} }, cosmetics: {}, clients: {}, campaign: { events: {}, summit: {}, endings: {} }, quiz: { categories: {}, questions: {} }, glossary: [], extensions: {}
};

for (const r of raw.roles) overlay.roles[r.id] = { label: r.label, short: r.short, description: r.description, typicalMethods: [...(r.typicalMethods || [])] };
for (const p of raw.planets) {
  overlay.planets[p.id] = {
    tagline: p.tagline, description: p.description, look: p.look, culture: p.culture, politics: p.politics, supernatural: p.supernatural,
    species: { description: p.species.description, traits: [...p.species.traits] },
    leader: { title: p.leader.title },
    dispute: { title: p.dispute.title, summary: p.dispute.summary, factions: p.dispute.factions.map((f) => ({ name: f.name, goal: f.goal })) }
  };
}
for (const c of raw.documentation.categories) overlay.documentation.categories[c.id] = c.label;
for (const [sid, sec] of Object.entries(raw.documentation.sections)) {
  const o = { label: sec.label, hint: sec.hint, options: {} };
  for (const [cat, arr] of Object.entries(sec.options)) {
    o.options[cat] = {};
    for (const opt of arr) o.options[cat][opt.id] = opt.label;
  }
  overlay.documentation.sections[sid] = o;
}
for (const it of raw.cosmetics) overlay.cosmetics[it.id] = { name: it.name, description: it.description };
for (const c of raw.clients) {
  const o = {
    ageStage: c.ageStage, tagline: c.tagline, summary: c.summary, pronouns: pronounFi(c.pronouns, c.name),
    situation: {
      developmentalStage: c.situation.developmentalStage, biological: c.situation.biological, psychological: c.situation.psychological, social: c.situation.social,
      serviceNeeds: [...c.situation.serviceNeeds], wishes: [...c.situation.wishes], riskFactors: [...c.situation.riskFactors], protectiveFactors: [...c.situation.protectiveFactors], strengths: [...c.situation.strengths]
    },
    political: { stakes: c.political.stakes }, methods: [...(c.methods || [])], sessions: {}
  };
  for (const s of c.sessions) {
    const so = {
      title: s.title, summary: s.summary, requestMessage: s.requestMessage,
      outcomes: { strong: s.outcomes.strong, mixed: s.outcomes.mixed, poor: s.outcomes.poor },
      debrief: { method: s.debrief.method, whatWentWell: s.debrief.whatWentWell, alternatives: s.debrief.alternatives, theory: s.debrief.theory },
      documentation: { feedback: s.documentation.feedback },
      nodes: {}
    };
    for (const [nid, node] of Object.entries(s.nodes)) {
      const no = { text: node.text || '' };
      if (Array.isArray(node.textVariants) && node.textVariants.length) no.textVariants = node.textVariants.map((tv) => tv.text);
      if (Array.isArray(node.options)) {
        no.options = node.options.map((op) => ({ text: op.text, method: op.method, feedback: op.feedback }));
      }
      so.nodes[nid] = no;
    }
    o.sessions[s.id] = so;
  }
  overlay.clients[c.id] = o;
}
for (const ev of raw.campaign.events) overlay.campaign.events[ev.id] = { title: ev.title, from: ev.from, body: ev.body, options: ev.options.map((o) => ({ text: o.text, outcome: o.outcome })) };
overlay.campaign.summit = { title: raw.campaign.summit.title, from: raw.campaign.summit.from, body: raw.campaign.summit.body, options: raw.campaign.summit.options.map((o) => ({ text: o.text, outcome: o.outcome })) };
for (const e of raw.campaign.endings) overlay.campaign.endings[e.id] = { title: e.title, text: e.text, advice: e.advice };
for (const cat of raw.quiz.categories) overlay.quiz.categories[cat] = cat;
for (const q of raw.quiz.questions) overlay.quiz.questions[q.id] = { question: q.question, options: [...q.options], explanation: q.explanation };
// glossary: keep original English strings under orig before translation
overlay.glossary = raw.glossary.map((t) => ({ orig: t.term, term: t.term, category: t.category, definition: t.definition, related: [...(t.related || [])] }));
for (const mod of raw.extensions) overlay.extensions[mod.id] = { text: mod.text, options: mod.options.map((o) => ({ text: o.text, method: o.method, feedback: o.feedback })) };

// 2) Collect unique strings to translate (skip pronouns 'hän'/'he' and glossary orig)
const need = new Set();
const placeholders = []; // ordered placeholder names
function protect(str) {
  return String(str).replace(/\{(\w+)\}/g, (m, key) => {
    let i = placeholders.indexOf(key);
    if (i < 0) { i = placeholders.length; placeholders.push(key); }
    return `⟦${i}⟧`;
  });
}
function restore(str) {
  return String(str).replace(/⟦\s*(\d+)\s*⟧/g, (m, i) => `{${placeholders[Number(i)] ?? i}}`);
}
function collect(v, key = '') {
  if (typeof v === 'string') {
    if (key === 'pronouns' || key === 'orig') return;
    if (!/[A-Za-z]/.test(v)) return;
    need.add(v);
  } else if (Array.isArray(v)) v.forEach((x) => collect(x, key));
  else if (v && typeof v === 'object') for (const [k, val] of Object.entries(v)) collect(val, k);
}
collect(overlay);
const strings = [...need];
console.log(`Unique content strings: ${strings.length}`);

// Unambiguous English function words only (avoid short words that are also Finnish words, e.g. "on", "in", "no", "so", "to", "as", "me", "my", "we", "it", "be", "do", "or", "an", "he", "us").
const EN_STOPWORDS = new Set(['the','and','that','you','with','for','is','are','this','your','they','have','has','was','were','not','but','from','can','will','would','should','could','there','their','what','how','when','who','which','does','did','been','she','his','her','its','our','them','these','those','because','about','into','over','after','before','more','most','some','any','all','only','also','just','than','then','too','very','well','even','still','such','through','while','where','why','of']);
function placeholdersOf(str) {
  return [...String(str).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
}
function looksUntranslated(en, fi) {
  if (typeof fi !== 'string' || !fi.trim()) return true;
  if (placeholdersOf(en) !== placeholdersOf(fi)) return true;
  const tokens = fi.toLowerCase().replace(/[^a-zåäö'’\s-]/gi, ' ').split(/\s+/).filter(Boolean);
  const stopCount = tokens.filter((w) => EN_STOPWORDS.has(w)).length;
  if (stopCount >= 2 && stopCount / tokens.length >= 0.07) return true;
  if (stopCount >= 4) return true;
  const looksSentence = en.length > 14 && /\b[a-z]{2,}\s+[a-z]{2,}\b/i.test(en);
  if (looksSentence && fi.trim() === en.trim()) return true;
  return false;
}

// 2b) Reuse existing translations where possible (makes this script fast + safe to re-run); audit for untranslated leftovers.
const cache = new Map();
const retrySingles = new Set();
let seeded = 0;
try {
  const existing = JSON.parse(readFileSync(OUT, 'utf8'));
  (function seed(skel, cur, key = '') {
    if (typeof skel === 'string') {
      if (key === 'pronouns' || key === 'orig') return;
      if (typeof cur === 'string' && cur.trim() && cache.size < 100000) {
        if (looksUntranslated(skel, cur)) retrySingles.add(skel);
        else { cache.set(skel, cur); seeded++; }
      }
    } else if (Array.isArray(skel)) {
      if (Array.isArray(cur)) skel.forEach((x, i) => seed(x, cur[i], key));
    } else if (skel && typeof skel === 'object') {
      if (cur && typeof cur === 'object') for (const [k, val] of Object.entries(skel)) seed(val, cur[k], k);
    }
  })(overlay, existing);
  console.log(`Reused ${seeded} existing translations; ${retrySingles.size} need retranslation.`);
} catch (_e) { /* first build */ }

// 3) Translate in batches (protected placeholders)
async function translateBatch(batch, attempt = 0) {
  const params = batch.map((s) => `q=${encodeURIComponent(protect(s))}`).join('&');
  const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=fi&${params}`;
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const arr = Array.isArray(data) ? data : [data];
    if (arr.length !== batch.length) {
      // Some strings might be split/merged; fall back to one-by-one for this batch.
      if (batch.length > 1) {
        const out = [];
        for (const s of batch) out.push(await translateBatch([s], attempt));
        return out;
      }
      if (typeof arr[0] === 'string') return arr[0];
      throw new Error('Unexpected batch shape: ' + JSON.stringify(data).slice(0, 120));
    }
    return arr.map((x) => (typeof x === 'string' ? x : Array.isArray(x) && typeof x[0] === 'string' ? x[0] : String(x)));
  } catch (err) {
    if (attempt < 5) {
      await sleep(600 * (attempt + 1) * (attempt + 1));
      if (batch.length > 4 && attempt >= 2) {
        // split batch in half to reduce URL length / load
        const mid = Math.ceil(batch.length / 2);
        return [...(await translateBatch(batch.slice(0, mid), 0)), ...(await translateBatch(batch.slice(mid), 0))];
      }
      return translateBatch(batch, attempt + 1);
    }
    throw err;
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pendingStrings = strings.filter((s) => !cache.has(s));
// Build batches limited by 16 items and ~2300 encoded characters; suspicious retries are sent one at a time.
const batches = [];
let cur = [], curLen = 0;
for (const s of pendingStrings) {
  if (retrySingles.has(s)) {
    batches.push([s]);
    continue;
  }
  const len = encodeURIComponent(protect(s)).length + 3;
  if (cur.length >= 14 || curLen + len > 1900) { if (cur.length) batches.push(cur); cur = []; curLen = 0; }
  cur.push(s); curLen += len;
}
if (cur.length) batches.push(cur);
console.log(`Translating ${pendingStrings.length} strings in ${batches.length} batches...`);
let done = 0;
for (const batch of batches) {
  const out = await translateBatch(batch);
  batch.forEach((s, i) => cache.set(s, restore(out[i])));
  done += batch.length;
  if (done % 180 < 18 || done === pendingStrings.length) console.log(`  ${done}/${pendingStrings.length}`);
  await sleep(70);
}

// 4) Replace English strings in overlay with translations (skip protected keys)
function apply(v, key = '') {
  if (typeof v === 'string') {
    if (key === 'pronouns' || key === 'orig') return v;
    if (!/[A-Za-z]/.test(v)) return v;
    return cache.get(v) ?? v;
  }
  if (Array.isArray(v)) return v.map((x) => apply(x, key));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[k] = apply(val, k);
    return out;
  }
  return v;
}
const translated = apply(overlay);

// 5) Repairs / terminology tuning after machine translation.
// The English source string is passed alongside so terminology fixes only apply in the right sense:
// "curator" in Oren Lyss's art story must stay "kuraattori", while "school counsellor" becomes "koulukuraattori".
function tuneStr(value, source = '') {
  let s = String(value);
  const en = String(source || '');
  if (/curator/i.test(en) && !/school counsel/i.test(en)) {
    s = s.replace(/koulukuraattori/gi, (m) => (m[0] === 'K' ? 'Kuraattori' : 'kuraattori'));
  }
  if (/school counsel/i.test(en)) {
    s = s.replace(/(?<!koulu)kuraattori/gi, (m) => (/^[A-ZÅÄÖ]/.test(m) ? 'Koulukuraattori' : 'koulukuraattori'));
    s = s.replace(/(?<!koulu)kouluneuvoja(n)?/gi, (m, n) => (/^[A-ZÅÄÖ]/.test(m) ? 'Koulukuraattori' : 'koulukuraattori') + (n || ''));
    s = s.replace(/(?<!koulu)kouluohjaaja(n)?/gi, (m, n) => (/^[A-ZÅÄÖ]/.test(m) ? 'Koulukuraattori' : 'koulukuraattori') + (n || ''));
    s = s.replace(/(?<!koulu)koulukonsultti(n)?/gi, (m, n) => (/^[A-ZÅÄÖ]/.test(m) ? 'Koulukuraattori' : 'koulukuraattori') + (n || ''));
  }
  // the game's own term "spacellor" stays "spacellor" in Finnish
  s = s.replace(/avaruusmiehen/gi, 'spacellorin').replace(/avaruusmiehelle/gi, 'spacellorille').replace(/avaruusmiestä/gi, 'spacelloria').replace(/avaruusmiehet/gi, 'spacellorit').replace(/avaruusmies/gi, 'spacellor').replace(/avaruusloori/gi, 'spacellor');
  s = s.replace(/Avaruusmies/g, 'Spacellor').replace(/Avaruusloori/g, 'Spacellor');
  return s.replace(/  +/g, ' ').trim();
}
function tunePair(src, obj, key = '') {
  if (typeof obj === 'string') {
    if (key === 'orig' || key === 'pronouns') return obj;
    return tuneStr(obj, typeof src === 'string' ? src : '');
  }
  if (Array.isArray(obj)) return obj.map((x, i) => tunePair(Array.isArray(src) ? src[i] : undefined, x, key));
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const k of Object.keys(obj)) out[k] = tunePair(src && typeof src === 'object' ? src[k] : undefined, obj[k], k);
    return out;
  }
  return obj;
}
const finalOverlay = tunePair(overlay, translated);

// Manual terminology polish over machine translation (Finnish social-work vocabulary + natural game terms).
finalOverlay.roles.family_counselling.label = 'Perheneuvonta'; finalOverlay.roles.family_counselling.short = 'Perhe';
finalOverlay.roles.couples_counselling.label = 'Parisuhdeneuvonta'; finalOverlay.roles.couples_counselling.short = 'Parisuhde';
finalOverlay.roles.individual_counselling.label = 'Yksilöneuvonta'; finalOverlay.roles.individual_counselling.short = 'Yksilö';
finalOverlay.roles.art_based.label = 'Taidelähtöinen työ'; finalOverlay.roles.art_based.short = 'Taidelähtöinen';
finalOverlay.roles.rehabilitation.label = 'Kuntoutus'; finalOverlay.roles.rehabilitation.short = 'Kuntoutus';
finalOverlay.roles.service_guidance.label = 'Palveluohjaus'; finalOverlay.roles.service_guidance.short = 'Palveluohjaus';
finalOverlay.roles.school_counselling.label = 'Koulukuraattorityö'; finalOverlay.roles.school_counselling.short = 'Koulukuraattori';
finalOverlay.roles.school_counselling.description = 'Oppilashuoltotyötä kouluissa ja opiskeluyhteisöissä koulukuraattorina: kuuluminen, läsnäolo, turvallisuus, opiskelustressi, ystävyyssuhteet ja yhteistyö opettajien, perheiden ja muiden palvelujen kanssa.';
finalOverlay.roles.school_counselling.typicalMethods = ['Oppilashuoltokokous', 'Ratkaisukeskeiset keskustelut', 'Kuuluvuuden rakentaminen', 'Turvallisuussuunnittelu', 'Kodin ja koulun yhteistyö'];
if (finalOverlay.planets.ferrosol && finalOverlay.planets.ferrosol.dispute && Array.isArray(finalOverlay.planets.ferrosol.dispute.factions)) {
  for (const f of finalOverlay.planets.ferrosol.dispute.factions) {
    if (f.name === 'Guild Hardliners') f.name = 'Killan kovan linjan siipi';
    if (f.name === 'Reform Front') f.name = 'Uudistusrintama';
  }
}

Object.assign(finalOverlay.documentation.categories, {
  observations: 'Havainnot', needs: 'Arvioidut tarpeet', protective: 'Suojaavat tekijät', risks: 'Riskit ja huolet', planned: 'Suunnitellut tukitoimet'
});
Object.assign(finalOverlay.quiz.categories, {
  'Biopsychosocial model': 'Biopsykososiaalinen malli',
  'Prevention levels': 'Ennaltaehkäisyn tasot',
  'Client-centred work': 'Asiakaslähtöinen työ',
  'Empowerment': 'Voimaantuminen',
  'Ethics and values': 'Etiikka ja arvot',
  'Crisis work': 'Kriisityö',
  'Intervention methods': 'Interventiomenetelmät',
  'Service systems': 'Palvelujärjestelmät',
  'Recording & documentation': 'Kirjaaminen ja dokumentointi',
  'Key terms': 'Keskeiset käsitteet'
});

const COSMETIC_NAMES_FI = {
  eyes_star: 'Tähtisilmät', eyes_heart: 'Sydänsilmät', eyes_galaxy: 'Galaksin katse', eyes_prism: 'Prismasilmät',
  pattern_floral: 'Kukkakuvio', pattern_circuit: 'Piirikuvio', pattern_bubbles: 'Kuplakuvio', pattern_confetti: 'Konfettikuvio',
  clothes_hoodie: 'Mukava huppari', clothes_star_jacket: 'Tähtitakki', clothes_diplomat: 'Lähettilään takki', clothes_overalls: 'Tähtihaalurit',
  accessory_headphones: 'Käännöskuulokkeet', accessory_crown: 'Pikku kruunu', accessory_camera: 'Muistokamera', accessory_moth: 'Kumppanikoi', accessory_round_glasses_gold: 'Kultaiset pyöreät lasit',
  ship_rose: 'Keskiyön ruusumaali', ship_cloud: 'Yhdeksännen pilven maali', ship_lava: 'Pajon hehkumaali', ship_sakura: 'Sakuramaali',
  ship_part_library: 'Pieni kirjastokapseli', ship_part_flag: 'Concord-viiri', ship_part_kite: 'Aurinkoleija', ship_part_cactus: 'Pöytäkaktus'
};
for (const [id, name] of Object.entries(COSMETIC_NAMES_FI)) if (finalOverlay.cosmetics[id]) finalOverlay.cosmetics[id].name = name;
if (finalOverlay.cosmetics.ship_part_library) finalOverlay.cosmetics.ship_part_library.description = 'Kannellinen kirjastokapseli, jossa on rakastettuja kirjoja ja tyhjiä vihkoja.';
if (finalOverlay.cosmetics.ship_part_cactus) finalOverlay.cosmetics.ship_part_cactus.description = 'Pieni ruukkukaktus ohjaamon ikkunassa. Se on selvinnyt kolmesta planeettakriisistä ja yhdestä väliin jääneestä tapaamisesta.';

finalOverlay.campaign.endings.accord_of_accords.title = 'Sopimusten sopimus';
finalOverlay.campaign.endings.common_thread.title = 'Yhteinen lanka';
finalOverlay.campaign.endings.working_peace.title = 'Toimiva rauha';
finalOverlay.campaign.endings.fragile_orbit.title = 'Hauras kiertorata';
finalOverlay.campaign.endings.quiet_mediator.title = 'Hiljainen sovittelija';
finalOverlay.campaign.endings.ashes_and_aid.title = 'Tuhkasta apuun';
finalOverlay.campaign.endings.long_night.title = 'Pitkä yö';
finalOverlay.campaign.summit.title = 'Prismaran pöytä';
finalOverlay.extensions.ext_checkin.text = 'Ennen kuin jatkamme, haluan tarkistaa: olemme puhuneet aiheesta {need}. Mikä sinusta tuntuu juuri nyt tärkeimmältä?';
finalOverlay.extensions.ext_checkin.options[0].feedback = 'Tilanteen tarkistaminen ja asiakkaan oman fokuksen antaa hänen valita tekee työstä yhteistyötä.';

const GLOSSARY_CATS_FI = { 'Theory': 'Teoria', 'Values & ethics': 'Arvot ja etiikka', 'Methods': 'Menetelmät', 'Crisis & safety': 'Kriisi ja turvallisuus', 'Services & systems': 'Palvelut ja järjestelmät', 'Recording': 'Kirjaaminen', 'Finnish terms': 'Suomen kielen termit' };
const GLOSSARY_FI = {
  'Biopsychosocial model': { term: 'Biopsykososiaalinen malli', category: 'Teoria', definition: 'Kokonaisvaltainen tapa ymmärtää ihmisen tilannetta biologisten, psykologisten ja sosiaalisten ulottuvuuksien ja niiden vuorovaikutuksen kautta. Sosiaalityössä se tukee kokonaisvaltaista arviointia ilman, että ihmistä pelkistetään diagnoosiksi.' },
  'Biopsychosocial record': { term: 'Biopsykososiaalinen kirjaus', category: 'Kirjaaminen', definition: 'Jäsennelty kirjaus, jossa on Biologinen, Psykologinen ja Sosiaalinen osio sekä vapaamuotoinen Ideat-osio. Tässä pelissä kolmeen ensimmäiseen valitaan havaintoja, tarpeita, suojatekijöitä, riskejä ja suunniteltuja tukitoimia; Ideat on omaa pohdintaa eikä sitä pisteytetä.' },
  'Client-centred work': { term: 'Asiakaslähtöinen työ', category: 'Arvot ja etiikka', definition: 'Työskentelyä, joka lähtee asiakkaan omasta kokemuksesta, tavoitteista ja tahdista. Työntekijä tarjoaa lämpöä, osuvaa empatiaa ja aitoutta sekä kohtelee asiakasta oman elämänsä asiantuntijana.' },
  'Empathy': { term: 'Empatia', category: 'Teoria', definition: 'Kyky aistia toisen ihmisen tunteita ja viestiä ymmärrys ilman, että menettää oman näkökulmansa. Se on sekä vuorovaikutustaito että keskeinen eettinen arvo.' },
  'Working alliance': { term: 'Toimiva työsuhde (allianssi)', category: 'Teoria', definition: 'Työntekijän ja asiakkaan yhteistyösuhde: yhteisymmärrys tavoitteista ja tehtävistä sekä tunne yhteydestä. Se on yksi auttamisen tuloksia parhaiten ennustavista tekijöistä.' },
  'Empowerment': { term: 'Voimaantuminen', category: 'Teoria', definition: 'Prosessi, jossa ihmisen tai ryhmän valta, hallinnantunne ja itseluottamus vahvistuvat niin, että hän pystyy toimimaan itselleen tärkeissä asioissa. Siihen kuuluvat henkilökohtainen, suhteellinen ja poliittinen ulottuvuus.' },
  'Strengths perspective': { term: 'Vahvuusnäkökulma', category: 'Teoria', definition: 'Lähestymistapa, joka lähtee ihmisen jo olemassa olevista voimavaroista, taidoista, ihmissuhteista ja toiveista eikä vain puutteista ja riskeistä.' },
  'Resilience': { term: 'Resilienssi (selviytymiskyky)', category: 'Teoria', definition: 'Kyky jatkaa toimintaa tai toipua ja sopeutua vastoinkäymisissä. Resilienssi syntyy sekä yksilön selviytymiskeinoista että tukevasta ympäristöstä.' },
  'Prevention — universal': { term: 'Ennaltaehkäisy – universaali', category: 'Teoria', definition: 'Kaikille tarjottavat toimet, kuten koulun hyvinvointitunnit, perhekeskukset tai avoimet verkkopalvelut, joiden tavoitteena on estää ongelmien syntyminen.' },
  'Prevention — selective': { term: 'Ennaltaehkäisy – selektiivi', category: 'Teoria', definition: 'Tukea riskiryhmille tai ihmisille, joilla on kohonnut riski, esimerkiksi paljon poissaoleville oppilaille, nuorille omaishoitajille tai vasta muuttaneille perheille.' },
  'Prevention — indicated': { term: 'Ennaltaehkäisy – indikoitu', category: 'Teoria', definition: 'Kohdennettua tukea ihmisille, joilla on jo varhaisia oireita tai ensimmäinen ongelmajakso, tavoitteena estää paheneminen ja vähentää haittoja.' },
  'Psychoeducation': { term: 'Psykokasvatus', category: 'Menetelmät', definition: 'Ymmärrettävän tiedon ja taitojen jakamista yhteistyössä, jotta ihminen voi ymmärtää tilannettaan ja tehdä tietoisia valintoja. Sitä ei tehdä luennoimalla.' },
  'Motivational interviewing (MI)': { term: 'Motivoiva haastattelu (MI)', category: 'Menetelmät', definition: 'Yhteistyöhön perustuva keskustelutapa, joka vahvistaa ihmisen omaa motivaatiota ja sitoutumista muutokseen. Siinä käytetään avoimia kysymyksiä, vahvistuksia, heijastuksia ja yhteenvetoja sekä myötäillään vastustusta väittelemättä.' },
  'OARS': { term: 'OARS', category: 'Menetelmät', definition: 'Motivoivan haastattelun ydinosaamiset: avoimet kysymykset (Open questions), vahvistukset (Affirmations), heijastukset (Reflections) ja yhteenvedot (Summaries).' },
  'Change talk': { term: 'Muutospuhe', category: 'Menetelmät', definition: 'Asiakkaan omat lauseet halusta, kyvystä, syistä tai tarpeesta muutokseen. Työntekijä huomaa ja tutkii muutospuhetta painostamatta.' },
  'Sustain talk': { term: 'Säilyttämispuhe', category: 'Menetelmät', definition: 'Lauseet, jotka tukevat nykytilan säilyttämistä. Motivoivassa haastattelussa se on normaali osa ristiriitaisuutta, ja se heijastetaan eikä siitä väitellä.' },
  'Solution-focused brief work': { term: 'Ratkaisukeskeinen lyhytterapia', category: 'Menetelmät', definition: 'Vahvuuksiin perustuva lähestymistapa, joka keskittyy toivottuun tulevaisuuteen, poikkeuksiin ongelmassa ja pieniin seuraaviin askeliin. Tyypillisiä välineitä ovat ihmekysymys, skaalauskysymys ja selviytymiskysymykset.' },
  'Miracle question': { term: 'Ihmekysymys', category: 'Menetelmät', definition: 'Ratkaisukeskeinen kysymys, jossa asiakasta pyydetään kuvailemaan, miten arki olisi toisenlaista, jos ongelma ei olisi tiellä: ”Kuvittele, että tänä yönä tapahtuisi ihme…”' },
  'Exception question': { term: 'Poikkeuskysymys', category: 'Menetelmät', definition: 'Kysymys, joka tutkii hetkiä, jolloin ongelma olisi voinut tapahtua mutta ei tapahtunut tai oli lievempi, jotta asiakas löytää sen, mikä jo toimii.' },
  'Scaling question': { term: 'Skaalauskysymys', category: 'Menetelmät', definition: 'Kysymys, jossa asiakas sijoittaa tilanteensa, luottamuksensa tai toiveikkuutensa asteikolle (esim. 0–10) ja kuvaa, mikä siirtäisi sitä yhden askeleen ylöspäin. Se tekee edistymisestä näkyvää ja konkreettista.' },
  'Externalisation': { term: 'Ulkoistaminen', category: 'Menetelmät', definition: 'Narratiivinen käytäntö, jossa ongelma nimetään ihmisen ulkopuoliseksi asiaksi (esim. ”huolen sumu”), jotta ihminen voi ottaa siihen kantaa sen sijaan, että tulisi määritellyksi ongelman kautta.' },
  'Goal ladder': { term: 'Tavoitetikkaat', category: 'Menetelmät', definition: 'Ison tavoitteen pilkkomista pieniin, saavutettaviin askeliin, jotta edistymisen voi huomata ja siitä voi iloita.' },
  'Relapse prevention': { term: 'Retkahduksen ehkäisy', category: 'Menetelmät', definition: 'Suunnitelma siitä, miten varhaiset varoitusmerkit ja riskitilanteet tunnistetaan ja miten niihin vastataan, jotta takaisku ei muutu romahdukseksi. Retkahdus nähdään oppimiskokemuksena.' },
  'Warm handover': { term: 'Lämmin siirto', category: 'Palvelut ja järjestelmät', definition: 'Siirtymä toiseen palveluun, jossa työntekijä auttaa henkilökohtaisen yhteyden syntymistä, jakaa vain tarpeelliset tiedot suostumuksella ja varmistaa, että asiakas on otettu vastaan.' },
  'Referral': { term: 'Palveluun ohjaaminen', category: 'Palvelut ja järjestelmät', definition: 'Asiakkaan ohjaaminen tai tukeminen toiseen palveluun, joka voi vastata tarpeeseen. Hyvä ohjaus sisältää asiakkaan osallistumisen, selkeät tiedot ja seurannan.' },
  'Recovery orientation': { term: 'Toipumisorientaatio', category: 'Menetelmät', definition: 'Työtapa, joka keskittyy ihmisen omaan määritelmään mielekkäästä elämästä, toivoon, vahvuuksiin ja yhteisöön osallistumiseen pelkän oireiden vähentämisen sijaan.' },
  'Agency': { term: 'Toimijuus', category: 'Teoria', definition: 'Ihmisen kyky toimia ja tehdä valintoja tilanteensa mahdollisuuksien ja rajoitusten puitteissa. Työskentely vahvistaa toimijuutta sen sijaan, että ottaisi sen pois.' },
  'Professional reflection': { term: 'Ammatillinen reflektio', category: 'Arvot ja etiikka', definition: 'Oman työn huolellista pohtimista: omia oletuksia, tunteita, valtaa, eettisiä jännitteitä ja sitä, mitä voisi tehdä toisin. Sitä voi tehdä yksin, tiimissä tai työnohjauksessa.' },
  'Supervision': { term: 'Työnohjaus', category: 'Arvot ja etiikka', definition: 'Säännöllinen, jäsennelty tuki työntekijälle tapausten ja omien reaktioiden pohtimiseen, taitojen kehittämiseen ja eettisten ja emotionaalisten vaatimusten hallintaan. Se ei ole sama kuin esimiesvalvonta.' },
  'Case record / documentation': { term: 'Asiakaskirjaus / dokumentointi', category: 'Kirjaaminen', definition: 'Kirjallinen kuvaus kontakteista, havainnoista, suunnitelmista, päätöksistä ja niiden perusteista. Se tukee jatkuvuutta, asiakkaan osallisuutta, moniammatillista työtä ja oikeudellista vastuuta.' },
  'Objective observation vs interpretation': { term: 'Objektiivinen havainto vs tulkinta', category: 'Kirjaaminen', definition: 'Kirjataan mitä nähtiin tai kuultiin (”saapui 20 minuuttia myöhässä, kertoi ettei ollut nukkunut”) eikä päätellä syitä tai leimata (”oli selvästi huomionhakuinen”). Havainnot jättävät tilaa asiakkaan omalle merkitykselle.' },
  'SMART goal': { term: 'SMART-tavoite', category: 'Kirjaaminen', definition: 'Tavoite, joka on spesifi, mitattava, saavutettava, relevantti ja aikaan sidottu. Sosiaalityössä SMART-tavoitteet sovitaan yhdessä asiakkaan kanssa ja niitä arvioidaan yhdessä.' },
  'School counsellor': { term: 'Koulukuraattori', category: 'Suomen kielen termit', definition: 'Koulun ja oppilaitoksen sosiaalihuollon asiantuntija oppilas- ja opiskelijahuollossa. Koulukuraattori tukee oppilaiden ja opiskelijoiden hyvinvointia, osallisuutta, koulunkäyntiä ja ihmissuhteita sekä tekee yhteistyötä perheiden, opettajien ja muiden palvelujen kanssa.' },
  'Toimeentulotuki': { term: 'Toimeentulotuki', category: 'Suomen kielen termit', definition: 'Viimesijainen taloudellinen tuki Suomessa välttämättömiin jokapäiväisiin elinkustannuksiin. Perustoimeentulotukea haetaan Kelasta; täydentävää ja ehkäisevää toimeentulotukea hyvinvointialueelta.' }
};
for (const t of finalOverlay.glossary) {
  const rawTerm = raw.glossary.find((r) => r.term === t.orig);
  if (rawTerm && GLOSSARY_CATS_FI[rawTerm.category]) t.category = GLOSSARY_CATS_FI[rawTerm.category];
  const o = GLOSSARY_FI[t.orig.replace(/ - /g, ' — ')];
  if (o) { if (o.term) t.term = o.term; if (o.category) t.category = o.category; if (o.definition) t.definition = o.definition; }
}

// Glossary related terms: link to translated terms when the original related item matches a glossary term.
const termByOrig = new Map(raw.glossary.map((t, i) => [t.term, finalOverlay.glossary[i].term]));
for (let i = 0; i < raw.glossary.length; i++) {
  const origRel = raw.glossary[i].related || [];
  finalOverlay.glossary[i].related = origRel.map((r) => termByOrig.get(r) || finalOverlay.glossary[i].related[origRel.indexOf(r)] || r);
  delete finalOverlay.glossary[i].orig;
}
// Re-add orig keys needed by localize.js? localize expects array with orig for mapping. Keep orig alongside translated.
finalOverlay.glossary = finalOverlay.glossary.map((t, i) => ({ orig: raw.glossary[i].term, term: t.term, category: t.category, definition: t.definition, related: t.related }));

const remainingLeftovers = [...need].filter((s) => looksUntranslated(s, cache.get(s)));
if (remainingLeftovers.length) {
  console.log(`Still suspicious after translation: ${remainingLeftovers.length}`);
  for (const s of remainingLeftovers.slice(0, 12)) console.log('  ?', s.slice(0, 110), '=>', String(cache.get(s)).slice(0, 140));
}
finalOverlay.quiz.difficulty = { core: 'perus', applied: 'soveltava', challenge: 'haastava' };
writeFileSync(OUT, JSON.stringify(finalOverlay, null, 2) + '\n', 'utf8');
console.log(`Wrote ${OUT} (${(JSON.stringify(finalOverlay).length / 1024).toFixed(0)} KB)`);
