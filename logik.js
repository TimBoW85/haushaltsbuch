/* Reine Rechenlogik des Haushaltsbuchs: Kategorien, Einsortieren, CSV lesen. Ohne Anzeige. */
const Logik = (() => {
  // art: ein = Einnahme, aus = Ausgabe, neu = neutral (zählt nicht mit)
  const GRUPPEN = [
    { id: 'E', name: 'Einnahmen', kat: [['e1', 'Gehalt'], ['e2', 'Kindergeld'], ['e3', 'Steuererstattung'], ['e4', 'Geschenke & sonstige Einnahmen']] },
    { id: 'W', name: 'Wohnen', kat: [['w1', 'Hauskredit & Tilgungsersatz'], ['w2', 'Strom, Gas, Wasser'], ['w3', 'Haus, Abgaben & Rundfunk'], ['w4', 'Einmalige Großausgaben']] },
    { id: 'V', name: 'Versicherungen', kat: [['v1', 'Krankenversicherung'], ['v2', 'Übrige Versicherungen & Vorsorge']] },
    { id: 'A', name: 'Alltag & Kinder', kat: [['a1', 'Lebensmittel & Drogerie'], ['a2', 'Restaurants & Lieferdienste'], ['a3', 'Kleidung & Schuhe'], ['a4', 'Online & Anschaffungen'], ['a5', 'Freizeit & Körperpflege'], ['k1', 'Kinder: Essen & Kurse'], ['a6', 'Bargeld']] },
    { id: 'M', name: 'Auto & Verkehr', kat: [['m1', 'Tanken, Parken & Bahn'], ['m2', 'Werkstatt, Versicherung & Steuer']] },
    { id: 'T', name: 'Telefon & Abos', kat: [['t1', 'Telefon & Internet'], ['t2', 'Streaming & Musik'], ['t3', 'Software & KI']] },
    { id: 'G', name: 'Gesundheit', kat: [['g1', 'Arzt & Apotheke'], ['g2', 'Erstattungen für Arztkosten']] },
    { id: 'U', name: 'Urlaub', kat: [['u1', 'Urlaub & Reisen']] },
    { id: 'S', name: 'Sonstiges', kat: [['s1', 'Beruf, Bank & Spenden'], ['s2', 'Ungeklärt']] },
  ];
  const NEUTRAL = 'n';
  const NAME = { n: 'Umbuchung (zählt nicht)' }, GRUPPE = { n: 'N' };
  for (const g of GRUPPEN) for (const [k, n] of g.kat) { NAME[k] = n; GRUPPE[k] = g.id; }
  const istEin = k => GRUPPE[k] === 'E';

  // Was nur für den eigenen Haushalt gilt, steht verschlüsselt in der Datenbank und wird beim Öffnen ergänzt
  let STRENG = [], EIGEN = [], RATE = null, SAMMEL = null;
  const re = x => { try { return x ? new RegExp(x, 'i') : null; } catch { return null; } };
  function einstellen(e = {}) { const l = a => (a || []).map(([r, k]) => [re(r), k]).filter(x => x[0] && NAME[x[1]]); STRENG = [...l(e.streng), ...GRUND]; EIGEN = l(e.regeln); RATE = re(e.rate); SAMMEL = re(e.sammel); }
  // Eindeutige Fälle: gelten immer vor dem Gelernten
  const GRUND = [[/bezuege \d\d\/\d{4}/, 'e1'], [/kreditkartenabrechnung/, 'n'], [/kfz-steuer/, 'm2'], [/magenta ?tv|amazon music|kindle svcs/, 't2']];
  // Allgemeine Regeln für neue Buchungen, von oben nach unten. Geprüft wird „Händler | Zweck“ klein geschrieben.
  const REGELN = [
    [/bezuege \d\d\/\d{4}|gehalt|lohn /, 'e1'], [/familienkasse/, 'e2'], [/steuerverwaltung|finanzamt/, 'e3'], [/kreditkartenabrechnung|^umbuchung/, 'n'],
    [/baufinanz|bauspar|hypothek/, 'w1'], [/adac|kfz|autohaus|werkstatt|autopflege|wasch(anlage|strasse)/, 'm2'], [/versicherung/, 'v2'],
    [/telekom|congstar|mobilfunk|vodafone|telefonica|1&1/, 't1'], [/stadtwerke|energie|wasserwerk|wasserverband/, 'w2'], [/rundfunk ard|grundbesitz/, 'w3'],
    [/magenta ?tv|sky deutschland|wowtv|netflix|exaring|spotify|prime ?video|amazon music|kindle svcs|disney|paramount|rtl\+/, 't2'],
    [/openai|anthropic|claude|google|microsoft|instant ink/, 't3'], [/apothe|labor |physio|praxis|zahnarzt|klinik|pvs /, 'g1'], [/schwimmschule|musikschule|kita|schulverpflegung/, 'k1'],
    [/geldautomat|^ga nr/, 'a6'], [/booking\.com|airbnb|dertour|eurostar|hotel|jugendherberge/, 'u1'], [/entgeltabrechnung|kontof|dispozinsen|sollzins|entgelt|deutsche post|foerderver|förderver|mitgliedsbeitrag|spende/, 's1'],
    [/tankstelle|shell |jet |aral|avia|total serv|parkhaus|parken|parkplatz|apcoa|contipark|easypark|parkster|logpay|db vertrieb|deutsche bahn/, 'm1'],
    [/mcdonald|burger|kfc|doener|döner|pizza|bistro|cafe|café|sushi|restaurant|grill|eiscafe|takeaway|lieferando|trattoria|brauerei|kiosk/, 'a2'],
    [/ernsting|h[+.&]m |c[+.&]a |s\. ?oliver|tom tailor|bonprix|tchibo|deichmann|zalando|kleidung/, 'a3'], [/friseur|kino|eventim|schwimmbad|theater|decathlon|fitness|zoo/, 'a5'],
    [/rewe|edeka|aldi|lidl|kaufland|penny|netto|marktkauf|dm.drog|rossmann|mueller|baecker|bäcker|backer|metzger|getr.nke|supermarkt|wochenmarkt|drogerie/, 'a1'],
    [/amazon|amzn|ebay|ikea|tedi|woolworth|action|thalia|media markt|saturn|obi |toom|baumarkt|toys|euronics|moebel|möbel/, 'a4'],
  ];
  einstellen();
  const norm = s => (s || '').replace(/\s+/g, ' ').trim();
  function haendler(emp, zweck, bt) {
    emp = norm(emp); zweck = norm(zweck);
    if (/paypal/i.test(emp)) {
      const m = /Ihr Einkauf bei\s*(.*)$/i.exec(zweck), v = /(?:\/| )\.\s+([^,]+?)\s*,\s*Ihr/i.exec(zweck);
      let h = norm((m && m[1]) || (v && v[1]) || '').replace(/[ ,/.]+$/, '');
      if (/INSTANT TRANSFER/i.test(zweck)) return 'PayPal-Gutschrift';
      if (/mc-eur-plux/i.test(zweck)) return "McDonald's-App"; // so bucht PayPal Bestellungen in der McDonald's-App
      return h || 'PayPal ohne Händlerangabe';
    }
    if (!emp || emp === "'") {
      if (/Entgeltabrechnung/i.test(zweck)) return 'Kontoführung';
      if (/^Abrechnung/i.test(zweck)) return 'Dispozinsen';
      if (/EINZAHL/i.test(bt || '') || /EINZAHL/i.test(zweck)) return 'Bareinzahlung';
      if (/UMBUCH/i.test(bt || '')) return 'Umbuchung';
      return norm(zweck).slice(0, 40) || 'Ohne Angabe';
    }
    if (/^GA NR/i.test(emp)) return 'Geldautomat';
    if (/^REWE (Pay|SAGT)/i.test(emp)) return 'REWE';
    if (/WORLDPAY/i.test(emp) && /Instant Ink/i.test(zweck)) return 'HP Instant Ink';
    return norm(emp.split('/')[0]).replace(/ (GIR|SAGT) .*$/i, '').slice(0, 48);
  }
  const kurzZweck = (emp, z) => {
    z = norm(z);
    if (/paypal/i.test(emp || '')) return 'PayPal';
    if (/^\d{4}-\d\d-\d\dT/.test(z) || /ELV ?\d/.test(z)) return '';
    return z.replace(/ ?DATUM \d.*$/, '').slice(0, 90);
  };
  const schluessel = h => norm(h).toLowerCase().replace(/[^a-zäöüß0-9+& ]/g, ' ').replace(/\b\d{3,}\b/g, '').replace(/\s+/g, ' ').trim().slice(0, 18).trim();
  // Merkmal zum Lernen: der Händler, bei Lebensversicherungen dazu die Vertragsnummer
  const merkmal = r => schluessel(r.h) + ((/BEIT\.LEBEN (\d+)/.exec(r.z || '') || [])[1] || '').slice(-4);
  function streng(h, z) {
    const s = (h + ' | ' + (z || '')).toLowerCase();
    for (const [r, k] of STRENG) if (r.test(s)) return k;
    return null;
  }
  function nachRegeln(h, z, b) {
    const s = (h + ' | ' + (z || '')).toLowerCase();
    for (const [r, k] of STRENG) if (r.test(s)) return k;
    for (const [r, k] of [...EIGEN, ...REGELN]) if (r.test(s)) return k;
    return b > 0 ? 'e4' : 's2';
  }
  const rund = x => Math.round(x * 100) / 100;
  // Sammelabbuchung einer Versicherung: nach den Kürzeln im Zweck auf die Kategorien aufteilen
  function teile(h, z, b) {
    if (SAMMEL?.test(h) && /\bKV \d/.test(z || '') && b < 0) {
      const t = { v1: 0, v2: 0, w1: 0 };
      for (const m of z.matchAll(/\b([A-Z]{2}) (\d+(?:\.\d{3})*,\d\d)/g)) {
        const w = parseFloat(m[2].replace(/\./g, '').replace(',', '.'));
        t[m[1] === 'FR' ? 'w1' : /^(KV|GA|AR)$/.test(m[1]) ? 'v1' : 'v2'] -= w;
      }
      if (Math.abs(t.v1 + t.v2 + t.w1 - b) < 0.011) return Object.entries(t).filter(e => e[1]).map(([k, w]) => [k, rund(w)]);
    }
    return null;
  }
  // Buchungsmonat: Bezüge zählen für den Monat im Text, die Hausrate vom Monatsanfang für den Vormonat
  function monat(r, k) {
    const m = /Bezuege (\d\d)\/(\d{4})/.exec(r.z || '');
    if (m) return m[2] + '-' + m[1];
    if (RATE?.test(r.h) && +r.d.slice(8) <= 5) {
      let [j, mo] = r.d.split('-').map(Number); mo--; if (!mo) { mo = 12; j--; }
      return j + '-' + String(mo).padStart(2, '0');
    }
    return r.d.slice(0, 7);
  }
  function csv(text, trenner = ';') {
    const out = []; let z = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === trenner) { z.push(f); f = ''; }
      else if (c === '\n') { z.push(f.replace(/\r$/, '')); out.push(z); z = []; f = ''; }
      else f += c;
    }
    if (f || z.length) { z.push(f); out.push(z); }
    return out;
  }
  const zahl = s => rund(parseFloat(String(s).replace(/\./g, '').replace(',', '.')));
  const datum = s => { const m = /^(\d\d)\.(\d\d)\.(\d\d|\d{4})$/.exec((s || '').trim()); return m ? (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + m[2] + '-' + m[1] : null; };
  // Liest einen Export der Sparkasse (Girokonto CSV-CAMT oder Kreditkarte)
  function leseExport(text) {
    const z = csv(text.replace(/^\uFEFF/, '')), kopf = (z.shift() || []).map(s => s.trim()), i = n => kopf.indexOf(n);
    const rows = []; let vorgemerkt = 0;
    if (i('Buchungstag') >= 0 && i('Betrag') >= 0) {
      const iE = i('Beguenstigter/Zahlungspflichtiger');
      for (const r of z) {
        if (r.length < 5) continue;
        if (/vorgemerkt/i.test(r[i('Info')] || '')) { vorgemerkt++; continue; }
        const d = datum(r[i('Buchungstag')]), b = zahl(r[i("Betrag")]); if (!d || isNaN(b) || !b) continue;
        const h = haendler(r[iE], r[i('Verwendungszweck')], r[i('Buchungstext')]);
        const n = { d, b, h, z: kurzZweck(r[iE], r[i('Verwendungszweck')]), q: 'g' };
        // Belegnummer von PayPal: daran erkennt die App die Zahlung im PayPal-Bericht wieder
        if (n.z === 'PayPal') { const m = /^\s*(\d{12,14})\b/.exec(r[i('Kundenreferenz (End-to-End)')] || '') || /^\s*(\d{12,14})\b/.exec(r[i('Verwendungszweck')] || ''); if (m) n.ref = m[1]; }
        rows.push(n);
      }
      return { quelle: 'g', rows, vorgemerkt };
    }
    if (i('Buchungsbetrag') >= 0 && i('Transaktionsbeschreibung') >= 0) {
      for (const r of z) {
        const d = datum(r[i('Belegdatum')]), b = zahl(r[i('Buchungsbetrag')]); if (!d || isNaN(b)) continue;
        const h = norm(r[i('Transaktionsbeschreibung')]); if (/^lastschrift/i.test(h)) continue;
        rows.push({ d, b, h, z: 'Kreditkarte', q: 'k' });
      }
      return { quelle: 'k', rows, vorgemerkt: 0 };
    }
    return null;
  }
  // Liest den Aktivitätenbericht von PayPal. Er liefert nur Namen zu Belegnummern, niemals Buchungen.
  function lesePaypal(text) {
    text = text.replace(/^\uFEFF/, ''); const erste = text.slice(0, text.indexOf('\n') < 0 ? undefined : text.indexOf('\n'));
    if (!/Transaktionscode/.test(erste) || !/Brutto/.test(erste)) return null;
    const trenner = [',', ';', '\t'].sort((a, b) => erste.split(b).length - erste.split(a).length)[0];
    const z = csv(text, trenner), kopf = z.shift().map(norm), i = n => kopf.indexOf(n), w = (r, n) => i(n) < 0 ? '' : norm(r[i(n)]);
    if (i('Bankreferenz') < 0 || i('Zugehöriger Transaktionscode') < 0) return { ohneReferenz: true };
    const nach = new Map(), beleg = new Map();
    for (const r of z) { const c = w(r, 'Transaktionscode'); if (c) (nach.get(c) || nach.set(c, []).get(c)).push(r); }
    for (const r of z) {
      const ref = w(r, 'Bankreferenz'); if (!ref || !/^Bankgutschrift/i.test(w(r, 'Typ'))) continue;
      const l = nach.get(w(r, 'Zugehöriger Transaktionscode')) || [], q = l.find(x => w(x, 'Name') && !/^Warenkorb/i.test(w(x, 'Typ'))); if (!q) continue;
      beleg.set(ref, { b: zahl(w(r, 'Brutto')), h: w(q, 'Name').replace(/ \d{6,}$/, '').slice(0, 48), privat: /^(Handyzahlung|Allgemeine Zahlung|Geld )/i.test(w(q, 'Typ')), art: w(q, 'Artikelbezeichnung') || w(q, 'Betreff'), hin: w(q, 'Hinweis') });
    }
    return { beleg };
  }
  // Welche Zeilen der Datei fehlen noch? Verglichen wird je Tag und Betrag die Anzahl.
  function neueZeilen(datei, vorhanden, ab) {
    const key = r => r.q + '|' + r.d + '|' + r.b.toFixed(2), da = new Map();
    for (const r of vorhanden) { const k = key(r); (da.get(k) || da.set(k, []).get(k)).push({ s: schluessel(r.h), r }); }
    const neu = [], paare = [], offen = new Map(); let alt = 0, bekannt = 0;
    for (const r of datei) { if (r.d < ab) { alt++; continue; } const k = key(r); (offen.get(k) || offen.set(k, []).get(k)).push(r); }
    for (const [k, l] of offen) {
      const v = [...(da.get(k) || [])]; let rest = [];
      for (const r of l) { const j = v.findIndex(x => x.s === schluessel(r.h)); if (j >= 0) { paare.push([v.splice(j, 1)[0].r, r]); bekannt++; } else rest.push(r); }
      // Gleicher Tag und Betrag, aber anderer Name: eindeutig nur, wenn genau eine Buchung übrig ist
      if (v.length === 1 && rest.length === 1) paare.push([v[0].r, rest[0]]);
      const n = Math.min(v.length, rest.length); bekannt += n; neu.push(...rest.slice(n));
    }
    neu.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
    return { neu, bekannt, alt, paare };
  }
  return { einstellen, istRate: h => !!RATE && RATE.test(h), hatRate: () => !!RATE, GRUPPEN, NAME, GRUPPE, NEUTRAL, REGELN, istEin, haendler, kurzZweck, schluessel, merkmal, streng, nachRegeln, teile, monat, csv, zahl, datum, leseExport, lesePaypal, neueZeilen, rund };
})();
if (typeof module !== 'undefined') module.exports = Logik;
