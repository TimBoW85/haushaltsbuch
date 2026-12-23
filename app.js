{
const $ = i => document.getElementById(i), main = $('main'), dlg = $('dlg'), L = Logik;
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], KURZ = MON.map(m => m.slice(0, 3));
const START = 2026, AB = START + '-01-01';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf0 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }), nf2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mz = s => s.replace('-', '−'), eur = x => mz(nf0.format(Math.round(x) || 0)) + ' €', eur2 = x => mz(nf2.format(x)) + ' €', z0 = x => Math.round(x) ? mz(nf0.format(Math.round(x))) : '–';
const p2 = n => String(n).padStart(2, '0'), heute = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
const mName = m => MON[+m.slice(5) - 1] + ' ' + m.slice(0, 4), tag = d => d.slice(8) + '.' + d.slice(5, 7) + '.';
const vz = k => L.istEin(k) || k === 'n' ? 1 : -1; // Ausgaben werden als positive Beträge gezeigt
const S = { v: 'monat', m: heute().slice(0, 7), auf: {}, f: { q: '', k: '', m: '' }, n: 100 };
const jahr = () => +S.m.slice(0, 4);
let db = null, dl = { save: async x => Tor.sichere(x.filename, x.data) }, bereit = false, fehler = '', KONTO = null, D = { pakete: null, manuell: {}, aenderungen: {}, regeln: {}, budgets: {}, planung: {} }, B = [], SUM = {}, imp = null;

/* ---------- Daten zusammenführen ---------- */
function rechne() {
  B = []; SUM = {};
  const auf = bank => {
    // Der Name aus dem PayPal-Bericht ersetzt nur die Anzeige; verglichen wird weiter mit dem Original der Bank
    const o = D.aenderungen[bank.i] || {}, r = o.h ? { ...bank, h: o.h } : bank, rg = D.regeln[rid(L.merkmal(r))];
    const k = o.k || (rg && rg.von === r.k ? rg.k : r.k);
    let p = o.p || (k === r.k && r.p) || [[k, r.b]];
    if (r.bar) p = [...p, ['a6', -r.b]];
    const mo = o.m || L.monat(r, k);
    B.push({ r, bank, i: r.i, k, p, mo, n: o.n || '', geaendert: !!D.aenderungen[r.i] });
    const s = SUM[mo] ||= {};
    for (const [kk, b] of p) s[kk] = (s[kk] || 0) + b;
  };
  for (const d of Object.values(D.pakete || {})) for (const r of d.rows || []) auf(r);
  for (const [i, r] of Object.entries(D.manuell)) auf({ ...r, i });
  B.sort((a, b) => a.r.d < b.r.d ? 1 : a.r.d > b.r.d ? -1 : a.i < b.i ? 1 : -1);
}
const rid = m => 'r-' + [...m].map(c => /[a-z0-9]/.test(c) ? c : c.charCodeAt(0).toString(36)).join('').slice(0, 60);
const w = (m, k) => (SUM[m]?.[k] || 0) * vz(k);
const ein = m => L.GRUPPEN[0].kat.reduce((a, [k]) => a + (SUM[m]?.[k] || 0), 0);
const aus = m => -Object.entries(SUM[m] || {}).reduce((a, [k, b]) => a + (k !== 'n' && !L.istEin(k) ? b : 0), 0);
const monate = j => KURZ.map((_, i) => j + '-' + p2(i + 1));
const fertig = j => j < START ? [] : monate(j).filter(m => SUM[m] && m < heute().slice(0, 7));
const schnitt = (j, f) => { const l = fertig(j); return l.length ? l.reduce((a, m) => a + f(m), 0) / l.length : null; };
function budget(j) { for (let x = j; x >= START; x--) if (D.budgets[x]) return D.budgets[x].werte || {}; return {}; }
function jahre() { const s = new Set([START, +heute().slice(0, 4)]); for (const m in SUM) if (+m.slice(0, 4) >= START) s.add(+m.slice(0, 4)); s.add(START + 1); return [...s].sort(); }
function ampel(m, k) {
  const g = budget(+m.slice(0, 4))[k]; if (!g) return null;
  const x = w(m, k), jetzt = m === heute().slice(0, 7), t = +heute().slice(8), tage = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
  if (x > g + .5) return { g, x, c: 'rot', t: eur(x - g) + ' über Budget' };
  if (jetzt && x / t * tage > g * 1.02) return { g, x, c: 'knapp', t: 'knapp, noch ' + eur(g - x) };
  return { g, x, c: '', t: jetzt ? 'im Plan, noch ' + eur(g - x) : 'eingehalten' };
}

/* ---------- Bausteine ---------- */
const opt = (sel, neu = true) => L.GRUPPEN.map(g => `<optgroup label="${esc(g.name)}">` + g.kat.map(([k, n]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${esc(n)}</option>`).join('') + '</optgroup>').join('') + (neu ? `<option value="n"${sel === 'n' ? ' selected' : ''}>${esc(L.NAME.n)}</option>` : '');
function zeile(x, kat) {
  const teil = kat && (x.p.length > 1) ? x.p.filter(p => p[0] === kat).reduce((a, p) => a + p[1], 0) : x.r.b;
  const klein = [x.n, x.r.z && x.r.z !== x.r.h ? x.r.z : '', x.p.length > 1 && !x.r.bar ? 'aufgeteilt, gesamt ' + eur2(x.r.b) : '', x.r.bar ? 'bar bezahlt' : ''].filter(Boolean).join(' · ');
  return `<div class="b"><span>${tag(x.r.d)}</span><span class="wer">${esc(x.r.h)}${klein ? `<small>${esc(klein)}</small>` : ''}</span><span class="bt${teil > 0 ? ' plus' : ''}">${eur2(teil)}</span>`
    + (x.p.length > 1 && !x.r.bar ? `<span class="leise">aufgeteilt</span>` : `<select id="k-${esc(x.i)}" data-kat="${esc(x.i)}" aria-label="Kategorie für ${esc(x.r.h)}">${opt(x.k)}</select>`)
    + `<button data-a="dlg" data-i="${esc(x.i)}" aria-label="${esc(x.r.h)} bearbeiten">⋯</button></div>`;
}
function posten(m, k) {
  const l = B.filter(x => x.mo === m && x.p.some(p => p[0] === k));
  if (!l.length) return '<div class="posten leise">Keine Buchungen.</div>';
  return `<div class="posten">${l.slice(0, 40).map(x => zeile(x, k)).join('')}${l.length > 40 ? `<button class="text" data-a="alle" data-k="${k}" data-m="${m}">Alle ${l.length} Buchungen anzeigen</button>` : ''}</div>`;
}
function katzeile(m, k) {
  const a = ampel(m, k), x = w(m, k), n = B.filter(b => b.mo === m && b.p.some(p => p[0] === k)).length, o = S.auf[k], j = jahr(), sn = schnitt(j, q => w(q, k)) ?? schnitt(j - 1, q => w(q, k));
  if (!a) return `<div class="kat"><button class="kopf flach" id="o-${k}" data-a="auf" data-k="${k}" aria-expanded="${!!o}"><span><span class="pfeil">›</span> <b>${esc(L.NAME[k])}</b> <span class="zusatz">${n} ${n === 1 ? 'Buchung' : 'Buchungen'}</span></span><span class="zusatz">${sn === null ? '' : 'Ø ' + eur(sn)}</span><span class="bt"><strong>${eur(x)}</strong></span></button>${o ? posten(m, k) : ''}</div>`;
  return `<div class="kat ${a.c}"><button class="kopf" id="o-${k}" data-a="auf" data-k="${k}" aria-expanded="${!!o}"><span><span class="pfeil">›</span> <b>${esc(L.NAME[k])}</b></span><span class="bt"><strong>${eur(x)}</strong> von ${eur(a.g)}</span>`
    + `<span class="balken"><i style="width:${Math.max(0, Math.min(100, x / a.g * 100)).toFixed(1)}%"></i></span><span class="ampel">${a.t}</span>`
    + `<span class="zusatz">${sn === null ? '' : 'Ø ' + eur(sn)}</span></button>${o ? posten(m, k) : ''}</div>`;
}

/* ---------- Kontostand ---------- */
// Fortgeschrieben wird ab dem eingetragenen Stand mit den Buchungen des Girokontos, die danach kamen
const giro = () => B.filter(x => x.bank.q === 'g').map(x => x.bank);
function kontostand() {
  if (!KONTO) return null; let b = KONTO.b, d = KONTO.d, tag = 0, n = 0;
  for (const r of giro()) { if (r.d > KONTO.d) { b += r.b; if (r.d > d) d = r.d; } else if (r.d === KONTO.d) { tag += r.b; n++; } }
  if (KONTO.tag !== null && KONTO.tag !== undefined) b += tag - KONTO.tag; // am selben Tag später gebucht
  return { b: L.rund(b), d };
}
function lage(m) {
  if (m !== heute().slice(0, 7)) return ''; const k = kontostand();
  return `<div class="lage"><div>${k ? `<span>Girokonto<small>gebucht bis ${tag(k.d)}${k.d.slice(0, 4)} · <button class="text" data-a="konto">Anpassen</button></small></span><b class="zahl ${k.b < 0 ? 'minus' : ''}">${eur(k.b)}</b>` : '<span>Girokonto<small>Einmal eintragen, danach schreibt ihn jeder Export fort.</small></span><button data-a="konto">Kontostand eintragen</button>'}</div></div>`;
}
function kontodialog() {
  const k = kontostand(); dx = {};
  dlg.innerHTML = `<h2 style="margin:0 0 6px;border:0">Kontostand Girokonto</h2><p>Trag den <strong>gebuchten</strong> Stand aus der Sparkassen-App ein, ohne vorgemerkte Umsätze. Am genauesten ist er direkt nach dem Einlesen eines Exports.</p><div class="felder"><label>Das Konto ist<select id="ko-v"><option value="1">im Plus</option><option value="-1"${k && k.b < 0 ? ' selected' : ''}>im Minus</option></select></label><label>Betrag in Euro<input id="ko-b" inputmode="decimal" placeholder="1.250,00" value="${k ? nf2.format(Math.abs(k.b)) : ''}"></label><label>Stand vom<input type="date" id="ko-d" max="${heute()}" value="${heute()}"></label></div><p id="ko-f" class="minus" role="alert"></p><div class="reihe" style="margin-top:14px"><button class="voll" data-a="kosave">Speichern</button><button data-a="dzu">Abbrechen</button></div>`;
  dlg.showModal();
}
function kontospeichern() {
  const t = $('ko-b').value.trim(), b = Math.abs(L.zahl(t.replace(/[−\s€-]/g, '').replace(/^(\d+)\.(\d\d?)$/, '$1,$2'))), d = $('ko-d').value;
  if (!t || isNaN(b)) return $('ko-f').textContent = 'Bitte einen Betrag eintragen, zum Beispiel 590,57.';
  if (!d || d < AB || d > heute()) return $('ko-f').textContent = 'Bitte ein Datum bis heute wählen.';
  const l = giro().filter(r => r.d === d); KONTO = { b: L.rund(b * +$('ko-v').value), d, tag: l.length ? L.rund(l.reduce((a, r) => a + r.b, 0)) : null, am: new Date().toISOString() };
  const k = KONTO; dlg.close(); zeig(true); sichere(() => db.doc('einstellungen/konto').set(k), 'Kontostand gespeichert');
}

/* ---------- Auswertungen und Prognose ---------- */
const plusM = (m, n) => { const [j, x] = m.split('-').map(Number), i = j * 12 + x - 1 + n; return Math.floor(i / 12) + '-' + p2(i % 12 + 1); };
const W = { f: 'ea', art: 'm', rueck: 6, sel: '', gross: false }; // Auswahl in der Ansicht
const OFFEN = ['e3', 'e4', 'w4', 'u1']; // lässt sich nicht aus dem Schnitt ableiten, zählt nur als geplanter Posten
const FEST = ['e1', 'e2', 'w1', 'w2', 'w3', 'v1', 'v2', 't1', 't2', 'k1']; // kommt einmal im Monat, nicht über den Monat verteilt
const volle = () => Object.keys(SUM).filter(m => m >= START + '-01' && m < heute().slice(0, 7) && SUM[m].e1).sort().slice(-12);
// Erwartete Summen je Kategorie, Ausgaben negativ wie in SUM
function erwartet(m) {
  const jetzt = heute().slice(0, 7), ist = SUM[m] || {}; if (m < jetzt) return ist;
  const v = volle(), o = {}, plan = {}, jm = +heute().slice(8) / new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
  for (const p of Object.values(D.planung)) if (p.m === m) plan[p.k] = (plan[p.k] || 0) + p.b;
  for (const g of L.GRUPPEN) for (const [k] of g.kat) {
    let x = 0;
    if (k === 'e1' || k === 'e2') { const l = [...v, jetzt].filter(q => SUM[q]?.[k]).pop(); x = l ? SUM[l][k] : 0; }
    else if (!OFFEN.includes(k) && v.length) x = v.reduce((a, q) => a + (SUM[q][k] || 0), 0) / v.length;
    const i = ist[k] || 0, p = plan[k] || 0;
    if (m === jetzt) { // laufender Monat: Gebuchtes bleibt, nur der Rest wird geschätzt
      if (OFFEN.includes(k) || FEST.includes(k)) { x += p; x = x < 0 ? Math.min(x, i) : x > 0 ? Math.max(x, i) : i; } else x = i + x * (1 - jm) + p;
    } else x += p + i;
    if (x) o[k] = x;
  }
  return o;
}
const kats = f => f === 'ein' ? L.GRUPPEN[0].kat.map(x => x[0]) : f === 'aus' ? L.GRUPPEN.slice(1).flatMap(g => g.kat).map(x => x[0]) : f[0] === 'G' ? L.GRUPPEN.find(g => g.id === f.slice(2)).kat.map(x => x[0]) : [f.slice(2)];
const sicht = f => kats(f).filter(k => W.gross || k !== 'w4' || f === 'K:w4');
const vorz = (f, k) => L.istEin(k) || f === 'K:g2' ? 1 : -1;
const mass = (s, f) => sicht(f).reduce((a, k) => a + (s[k] || 0) * vorz(f, k), 0);
const reihen = () => W.f === 'ea' ? ['ein', 'aus'] : [W.f];
const rName = f => f === 'ein' ? 'Einnahmen' : f === 'aus' ? 'Ausgaben' : f[0] === 'G' ? L.GRUPPEN.find(g => g.id === f.slice(2)).name : L.NAME[f.slice(2)];
const istEinnahme = f => f === 'ein' || f === 'G:E' || f[0] === 'K' && (L.istEin(f.slice(2)) || f === 'K:g2');
const addiere = l => { const o = {}; for (const s of l) for (const k in s) o[k] = (o[k] || 0) + s[k]; return o; };
function spalten() {
  const jetzt = heute().slice(0, 7), eine = (id, ms, kurz, lang) => ({ id, ms, kurz, lang, ist: addiere(ms.map(m => m <= jetzt ? SUM[m] || {} : {})), soll: addiere(ms.map(erwartet)), art: ms[ms.length - 1] < jetzt ? 'ist' : ms[0] > jetzt ? 'prog' : 'teil' });
  if (W.art === 'j') { const bis = +jetzt.slice(0, 4) + 1, l = []; for (let j = START; j <= bis; j++) l.push(eine(String(j), monate(j), String(j), 'Jahr ' + j)); return l; }
  const l = []; for (let n = -W.rueck; n <= 6; n++) { const m = plusM(jetzt, n); if (m >= START + '-01') l.push(eine(m, [m], KURZ[+m.slice(5) - 1], mName(m))); } return l;
}
function schritte(lo, hi) { const r = (hi - lo) / 4 || 1, e = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 2.5, 5, 10].find(x => x * e >= r) * e, o = []; for (let v = Math.floor(lo / s) * s; v < hi + s * .999; v += s) o.push(Math.round(v * 100) / 100); return o; }
function diagramm(sp) {
  const rs = reihen(), b = Math.max(280, Math.min(1120, main.clientWidth - parseFloat(getComputedStyle(main).paddingLeft) * 2)), H = 250, l = 50, r = 4, o = 22, u = 40, ph = H - o - u;
  const d = sp.map(c => rs.map(f => ({ f, i: mass(c.ist, f), s: mass(c.soll, f) }))), alle = d.flat().flatMap(x => [x.i, x.s]);
  const bud = W.art === 'm' && W.f[0] === 'K' ? budget(jahr())[W.f.slice(2)] : 0, v = volle(), mittel = W.f !== 'ea' && W.art === 'm' && v.length > 1 ? v.reduce((a, m) => a + mass(SUM[m], W.f), 0) / v.length : null;
  const linie = bud ? ['Budget', bud] : mittel ? ['Ø', mittel] : null, t = schritte(Math.min(0, ...alle), Math.max(1, ...alle, linie ? linie[1] : 0)), lo = t[0], hi = t[t.length - 1];
  const y = x => o + ph * (hi - x) / (hi - lo), band = (b - l - r) / sp.length, n = rs.length, bb = Math.min(24, (band - 6 - (n - 1) * 2) / n);
  const saeule = (x, a, e, kl) => { const y1 = y(Math.max(a, e)), h = Math.abs(y(a) - y(e)); if (h < .6) return ''; const q = Math.min(4, bb / 2, h), oben = e >= a; return `<path class="${kl}" d="${oben ? `M${x},${y1 + h}V${y1 + q}Q${x},${y1} ${x + q},${y1}H${x + bb - q}Q${x + bb},${y1} ${x + bb},${y1 + q}V${y1 + h}Z` : `M${x},${y1}V${y1 + h - q}Q${x},${y1 + h} ${x + q},${y1 + h}H${x + bb - q}Q${x + bb},${y1 + h} ${x + bb},${y1 + h - q}V${y1}Z`}"/>`; };
  let g = t.map(x => `<line class="gl${x === 0 ? ' null' : ''}" x1="${l}" x2="${b - r}" y1="${y(x)}" y2="${y(x)}"/><text class="ax" x="${l - 6}" y="${y(x) + 4}" text-anchor="end">${mz(nf0.format(x))}</text>`).join('');
  sp.forEach((c, i) => {
    const x0 = l + band * i, xs = x0 + (band - n * bb - (n - 1) * 2) / 2; let s = '';
    d[i].forEach((z, j) => { const x = xs + j * (bb + 2), fa = istEinnahme(z.f) ? 'ein' : 'aus'; if (c.art !== 'prog') s += saeule(x, 0, z.i, 'sb ' + fa); if (c.art !== 'ist' && z.s - (c.art === 'prog' ? 0 : z.i)) { const von = c.art === 'prog' ? 0 : z.i; if (Math.abs(z.s) > Math.abs(von)) s += saeule(x, von, z.s, 'sp ' + fa); } });
    if (W.sel === c.id) g = `<rect class="wahl" x="${x0 + 1}" y="${o - 6}" width="${band - 2}" height="${H - o + 4}" rx="5"/>` + g;
    const j = i === 0 || c.id.slice(5) === '01' ? c.id.slice(0, 4) : '';
    g += s + `<text class="ax${W.sel === c.id ? ' fett' : ''}" x="${x0 + band / 2}" y="${H - 22}" text-anchor="middle">${band < 24 && i % 2 ? '' : c.kurz}</text>${W.art === 'm' && j ? `<text class="ax" x="${x0 + band / 2}" y="${H - 7}" text-anchor="middle">${j}</text>` : ''}`
      + `<rect class="treff" x="${x0}" y="0" width="${band}" height="${H}" tabindex="0" role="button" data-a="wsel" data-s="${c.id}" aria-label="${esc(c.lang + (c.art === 'ist' ? '' : ', Prognose') + ': ' + d[i].map(z => rName(z.f) + ' ' + eur(c.art === 'ist' ? z.i : z.s)).join(', '))}"/>`;
  });
  if (linie) g += `<line class="ref" x1="${l}" x2="${b - r}" y1="${y(linie[1])}" y2="${y(linie[1])}"/><text class="ax hof" x="${b - r - 2}" y="${y(linie[1]) - 6}" text-anchor="end">${linie[0]} ${eur(linie[1])}</text>`;
  const muster = f => `<pattern id="mu-${f}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="mg ${f}" width="6" height="6"/><rect class="ms ${f}" width="2.4" height="6"/></pattern>`;
  return `<div class="legende">${rs.map(f => `<span><i class="${istEinnahme(f) ? 'ein' : 'aus'}"></i>${esc(rName(f))}</span>`).join('')}<span><i class="pr"></i>Prognose</span></div><div class="dia"><svg width="${b}" height="${H}" viewBox="0 0 ${b} ${H}" role="group" aria-label="Diagramm"><defs>${muster('ein')}${muster('aus')}</defs>${g}</svg></div>`;
}
function rangliste(c) {
  const prog = c.art !== 'ist', s = prog ? c.soll : c.ist, f = W.f === 'ea' ? 'aus' : W.f; let l, titel;
  if (f[0] === 'K') {
    const k = f.slice(2), h = {}; if (c.art === 'prog') return '';
    for (const x of B) if (c.ms.includes(x.mo)) for (const [kk, b] of x.p) if (kk === k) { const q = L.schluessel(x.r.h).slice(0, 14).trim() || x.r.h; (h[q] ||= { n: x.r.h, b: 0 }).b += b * vorz(f, k); }
    l = Object.values(h).sort((a, b) => b.b - a.b).slice(0, 10); titel = 'Größte Posten nach Händler'; if (!l.length) return '';
  } else {
    l = sicht(f).map(k => ({ n: L.NAME[k], k: 'K:' + k, b: (s[k] || 0) * vorz(f, k) }));
    // In der Gesamtsicht zählen Arztkosten nach Abzug der Erstattungen, sonst sähen sie viel zu hoch aus
    if (f === 'aus') { l = l.filter(x => x.k !== 'K:g1' && x.k !== 'K:g2'); l.push({ n: 'Gesundheit nach Erstattungen', k: 'G:G', b: -((s.g1 || 0) + (s.g2 || 0)) }); }
    l = l.filter(x => Math.abs(x.b) >= .5).sort((a, b) => b.b - a.b); titel = f === 'ein' || f === 'G:E' ? 'Woher das Geld kommt' : 'Wohin das Geld geht'; }
  const max = Math.max(1, ...l.map(x => x.b)), sum = l.reduce((a, x) => a + Math.max(0, x.b), 0);
  return `<h3>${titel}, ${esc(c.lang)}${prog && f[0] !== 'K' ? ' (Prognose)' : ''}</h3><div class="rang">${l.map(x => { const i = `<span class="rn">${esc(x.n)}</span><span class="rb">${eur(x.b)}${x.b > 0 && f[0] !== 'K' ? `<small>${Math.round(x.b / sum * 100)} %</small>` : ''}</span><span class="rl"><i class="${istEinnahme(f) ? 'ein' : 'aus'}" style="width:${Math.max(0, x.b / max * 100)}%"></i></span>`; return x.k ? `<button data-a="wkat" data-k="${x.k}">${i}</button>` : `<div>${i}</div>`; }).join('')}</div>`;
}
function werteTabelle(sp) {
  const rs = reihen(), ea = W.f === 'ea';
  return `<details id="wtab"${W.tab ? ' open' : ''}><summary>Alle Werte als Tabelle</summary><div class="scroll"><table><thead><tr><th>${W.art === 'j' ? 'Jahr' : 'Monat'}</th>${rs.map(f => `<th>${esc(rName(f))}</th>`).join('')}${ea ? '<th>Übrig</th>' : ''}</tr></thead><tbody>${sp.map(c => { const v = rs.map(f => mass(c.art === 'ist' ? c.ist : c.soll, f)); return `<tr><td>${esc(W.art === 'j' ? c.id : c.lang)}${c.art === 'ist' ? '' : c.art === 'teil' ? ' (erwartet)' : ' (Prognose)'}</td>${v.map(x => `<td>${z0(x)}</td>`).join('')}${ea ? `<td>${z0(v[0] - v[1])}</td>` : ''}</tr>`; }).join('')}</tbody></table></div></details>`;
}
function geplant() {
  const jetzt = heute().slice(0, 7), l = Object.entries(D.planung).sort((a, b) => a[1].m < b[1].m ? -1 : 1);
  return `<h2>Geplante Posten</h2><p>Trag hier ein, was die Prognose nicht wissen kann: Urlaub, Steuererstattung, größere Anschaffungen. Regelmäßiges ist schon enthalten.</p>${l.map(([i, p]) => `<div class="kat reihe" style="padding:6px 4px"><span>${esc(p.h)}<br><span class="leise">${mName(p.m)} · ${esc(L.NAME[p.k])}${p.m < jetzt ? ' · vorbei' : ''}</span></span><b class="rechts zahl" style="font-size:17px">${eur(p.b)}</b><button class="text" data-a="planweg" data-i="${esc(i)}" aria-label="${esc(p.h)} entfernen">Entfernen</button></div>`).join('')}
  <form id="plan"><div class="felder"><label>Wofür<input id="ph" maxlength="60" placeholder="Restzahlung Urlaub" required></label><label>Betrag in Euro<input id="pb" inputmode="decimal" placeholder="1.200" required></label><label>Monat<select id="pm">${Array.from({ length: 18 }, (_, n) => plusM(jetzt, n)).map(m => `<option value="${m}">${mName(m)}</option>`).join('')}</select></label><label>Kategorie<select id="pk">${opt('u1', false)}</select></label></div><button class="voll">Einplanen</button></form>`;
}
function auswertung() {
  const sp = spalten(), v = volle(), jetzt = heute().slice(0, 7), ea = W.f === 'ea'; if (!sp.some(c => c.id === W.sel)) W.sel = (sp.find(c => c.art === 'teil') || sp[sp.length - 1]).id;
  const c = sp.find(x => x.id === W.sel), folge = Array.from({ length: 6 }, (_, n) => erwartet(plusM(jetzt, n + 1))), dm = (l, f) => l.length ? l.reduce((a, s) => a + mass(s, f), 0) / l.length : 0, vs = v.map(m => SUM[m]), hatGross = ea || W.f === 'aus' || W.f === 'G:W';
  const wahl = (f, n) => `<option value="${f}"${W.f === f ? ' selected' : ''}>${esc(n)}</option>`;
  let h = `<div class="felder"><label>Was<select id="wf">${wahl('ea', 'Einnahmen und Ausgaben')}${wahl('ein', 'Alle Einnahmen')}${wahl('aus', 'Alle Ausgaben')}${L.GRUPPEN.map(g => `<optgroup label="${esc(g.name)}">${g.kat.length > 1 && g.id !== 'E' ? wahl('G:' + g.id, g.name + ' gesamt') : ''}${g.kat.map(([k, n]) => wahl('K:' + k, n)).join('')}</optgroup>`).join('')}</select></label><label>Zeitraum<select id="wz">${[['m6', 'Monate, 6 zurück'], ['m12', 'Monate, 12 zurück'], ['j', 'Jahre']].map(([x, n]) => `<option value="${x}"${x === (W.art === 'j' ? 'j' : 'm' + W.rueck) ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>`;
  if (hatGross) h += `<label class="haken"><input type="checkbox" id="wg"${W.gross ? ' checked' : ''}> Einmalige Großausgaben mitzählen</label>`;
  if (!v.length) return h + '<p style="margin-top:16px">Für eine Auswertung braucht es mindestens einen vollen Monat mit Gehalt.</p>' + geplant();
  h += `<h2>${esc(ea ? 'Einnahmen und Ausgaben' : rName(W.f))} ${W.art === 'j' ? 'je Jahr' : 'je Monat'}</h2>`;
  const nk = v.length + (v.length === 1 ? ' vollen Monat' : ' vollen Monaten');
  if (ea) { const a = dm(folge, 'ein'), b = dm(folge, 'aus'); h += `<p>Für die nächsten sechs Monate rechnet die Prognose im Schnitt mit <strong>${eur(a)}</strong> Einnahmen und <strong>${eur(b)}</strong> Ausgaben. ${a >= b ? 'Übrig bleiben' : 'Es fehlen'} <strong>${eur(Math.abs(a - b))}</strong> im Monat.</p>`; }
  else { const a = dm(vs, W.f), b = dm(folge, W.f); h += OFFEN.includes(W.f.slice(2)) ? `<p>In den letzten ${nk} waren es im Schnitt <strong>${eur(a)}</strong>. Eine Prognose gibt es hier nur aus geplanten Posten.</p>` : `<p>In den letzten ${nk} waren es im Schnitt <strong>${eur(a)}</strong>. Die Prognose für die nächsten sechs Monate liegt bei <strong>${eur(b)}</strong> im Monat.</p>`; }
  h += diagramm(sp);
  const w1 = reihen().map(f => ({ f, i: mass(c.ist, f), s: mass(c.soll, f) }));
  h += `<div class="wahlzeile"><strong>${esc(c.lang)}</strong>${w1.map(z => `<span>${esc(rName(z.f))} <b>${eur(c.art === 'prog' ? z.s : z.i)}</b>${c.art === 'teil' ? ` bisher, erwartet <b>${eur(z.s)}</b>` : ''}</span>`).join('')}${ea ? `<span>${c.art === 'ist' ? 'Übrig' : 'Übrig erwartet'} <b>${eur(c.art === 'ist' ? w1[0].i - w1[1].i : w1[0].s - w1[1].s)}</b></span>` : ''}${c.art === 'prog' ? '<span class="leise">Prognose</span>' : ''}</div><p class="leise">Tippe auf eine Säule, um ${W.art === 'j' ? 'ein anderes Jahr' : 'einen anderen Monat'} zu wählen.</p>`;
  h += rangliste(c) + werteTabelle(sp) + geplant();
  const zf = ea ? 'aus' : W.f, regel = vs.map(s => sicht(zf).filter(k => !OFFEN.includes(k)).reduce((a, k) => a + (s[k] || 0) * vorz(zf, k), 0)), mi = regel.reduce((a, x) => a + x, 0) / regel.length, ab = regel.reduce((a, x) => a + Math.abs(x - mi), 0) / regel.length;
  return h + `<h2>So rechnet die Prognose</h2><p>Gehalt und Kindergeld werden mit dem letzten Stand fortgeschrieben. Alle regelmäßigen Ausgaben zählen mit dem Schnitt aus ${nk}. Urlaub, Steuererstattung, Geldgeschenke und Großausgaben sind nur enthalten, wenn sie oben eingeplant sind.</p>${ab >= 1 ? `<p>Es bleibt eine Schätzung: ${ea || W.f === 'aus' ? 'Die regelmäßigen Ausgaben' : 'Die Beträge'} lagen bisher in einem einzelnen Monat im Schnitt ${eur(ab)} über oder unter dem Mittelwert.</p>` : ''}`;
}

/* ---------- Ansichten ---------- */
const A = {
  monat() {
    const m = S.m, e = ein(m), a = aus(m), bud = budget(jahr()), ung = B.filter(x => x.mo === m && x.p.some(p => p[0] === 's2')), bk = Object.keys(L.NAME).filter(k => bud[k]);
    let h = `<div class="reihe"><button class="blatt" data-a="blatt" data-d="-1" aria-label="Voriger Monat"${m <= START + '-01' ? ' disabled' : ''}>‹</button><select id="msel" aria-label="Monat">${jahre().flatMap(j => monate(j)).map(x => `<option value="${x}"${x === m ? ' selected' : ''}>${mName(x)}</option>`).join('')}</select><button class="blatt" data-a="blatt" data-d="1" aria-label="Nächster Monat">›</button><button class="rechts" data-a="pdfm">Monatsbericht als PDF</button></div>`;
    h += `<div class="kpi"><div><span>Einnahmen</span><b class="zahl">${eur(e)}</b></div><div><span>Ausgaben</span><b class="zahl">${eur(a)}</b></div><div><span>${e >= a ? 'Übrig' : 'Fehlbetrag'}</span><b class="zahl ${e >= a ? 'plus' : 'minus'}">${eur(e - a)}</b></div></div>`;
    if (!SUM[m]) return h + `<p style="margin-top:20px">Für ${mName(m)} gibt es noch keine Buchungen.</p><p><button class="voll" data-a="geh" data-v="eintragen">Export einlesen oder Ausgabe eintragen</button></p>`;
    const fehlt = [];
    if (!SUM[m].e1) fehlt.push('das Gehalt'); if (!B.some(x => x.mo === m && L.istRate(x.r.h)) && L.hatRate()) fehlt.push('die Hausrate');
    h += lage(m);
    if (Tor.sicherungAlt() && B.length) h += '<div class="hinweis"><span>Auf diesem Gerät gibt es keine aktuelle Sicherung.</span><button class="text" data-a="geh" data-v="sicherheit">Jetzt sichern</button></div>';
    h += `<p class="leise">Erstattungen für Arztkosten sind bei den Ausgaben abgezogen, Umbuchungen zählen nicht mit.${fehlt.length ? ` In diesem Monat ${fehlt.length > 1 ? 'fehlen' : 'fehlt'} noch ${fehlt.join(' und ')}.` : ''}</p>`;
    if (ung.length) h += `<div class="hinweis"><span>${ung.length} ${ung.length === 1 ? 'Buchung ist' : 'Buchungen sind'} noch ungeklärt, zusammen ${eur(w(m, 's2'))}.</span><button class="text" data-a="alle" data-k="s2" data-m="${m}">Jetzt zuordnen</button></div>`;
    if (bk.length) h += '<h2>Budgets</h2>' + bk.map(k => katzeile(m, k)).join('');
    h += `<h2>${bk.length ? 'Übrige Kategorien' : 'Kategorien'}</h2>`;
    for (const g of L.GRUPPEN) {
      const l = g.kat.map(x => x[0]).filter(k => !bud[k] && SUM[m][k] !== undefined); if (!l.length) continue;
      h += `<div class="gruppe"><span>${esc(g.name)}</span><span>${eur(l.reduce((s, k) => s + w(m, k), 0))}</span></div>` + l.map(k => katzeile(m, k)).join('');
    }
    if (SUM[m].n !== undefined) h += `<div class="gruppe"><span>Umbuchungen, zählen nicht mit</span><span>${eur(SUM[m].n)}</span></div>${katzeile(m, 'n')}`;
    return h;
  },
  jahr() {
    const j = jahr(), ms = monate(j), E = ms.map(ein), U = ms.map(aus), e = E.reduce((a, b) => a + b, 0), a = U.reduce((x, y) => x + y, 0), max = Math.max(1, ...E, ...U), bud = budget(j), vj = fertig(j - 1).length > 0, nm = fertig(j).length;
    let h = `<div class="reihe"><h2 style="margin:0;border:0;padding:0">Das Jahr ${j}</h2><button class="rechts" data-a="pdfj">Jahresübersicht als PDF</button></div><div class="kpi"><div><span>Einnahmen</span><b class="zahl">${eur(e)}</b></div><div><span>Ausgaben</span><b class="zahl">${eur(a)}</b></div><div><span>${e >= a ? 'Übrig' : 'Fehlbetrag'}</span><b class="zahl ${e >= a ? 'plus' : 'minus'}">${eur(e - a)}</b></div></div>`;
    const gross = ms.reduce((s, m) => s + w(m, 'w4'), 0);
    if (gross > 1) h += `<p class="leise">Ohne die einmaligen Großausgaben von ${eur(gross)}: ${eur(e - a + gross)}.</p>`;
    h += `<div class="saeulen">${ms.map((m, i) => `<button data-a="zum" data-m="${m}" aria-label="${mName(m)}: Einnahmen ${eur(E[i])}, Ausgaben ${eur(U[i])}" title="${mName(m)}: ${eur(E[i])} / ${eur(U[i])}"><i style="height:${Math.max(0, E[i] / max * 100).toFixed(1)}%"></i><i style="height:${Math.max(0, U[i] / max * 100).toFixed(1)}%"></i></button>`).join('')}</div><div class="monate">${KURZ.map(x => `<span>${x}</span>`).join('')}</div><p class="leg leise" style="margin-top:8px"><i></i>Einnahmen<i class="a"></i>Ausgaben</p>`;
    const zelle = (k, m) => { const x = w(m, k), u = bud[k] && x > bud[k] + .5; return `<td class="${u ? 'ueber' : ''}">${Math.round(x) ? `<button data-a="alle" data-k="${k}" data-m="${m}" title="Buchungen anzeigen">${z0(x)}</button>` : '–'}</td>`; };
    h += `<h2>Kategorien und Monate</h2><p class="leise">In Euro. Ein Klick auf eine Zahl zeigt die Buchungen.${Object.keys(bud).some(k => bud[k]) ? ' Rot heißt: über dem Monatsbudget.' : ''} Ø ist der Schnitt der ${nm} abgeschlossenen Monate.</p><div class="scroll"><table><thead><tr><th>Kategorie</th>${KURZ.map(x => `<th>${x}</th>`).join('')}<th>Summe</th><th>Ø</th>${vj ? `<th>Ø ${j - 1}</th>` : ''}</tr></thead><tbody>`;
    const rest = f => { const l = ms.map(f), v = schnitt(j, f); return l.map(x => `<td>${z0(x)}</td>`).join('') + `<td class="sum">${z0(l.reduce((p, q) => p + q, 0))}</td><td>${v === null ? '–' : z0(v)}</td>` + (vj ? `<td>${z0(schnitt(j - 1, f))}</td>` : ''); };
    for (const g of L.GRUPPEN) {
      const l = g.kat.map(x => x[0]).filter(k => ms.some(m => SUM[m]?.[k]) || (vj && fertig(j - 1).some(m => SUM[m]?.[k]))); if (!l.length) continue;
      if (l.length > 1) h += `<tr class="g"><td>${esc(g.name)}</td>${rest(m => l.reduce((s, k) => s + w(m, k), 0))}</tr>`;
      for (const k of l) { const f = m => w(m, k), v = schnitt(j, f); h += `<tr${l.length > 1 ? '' : ' class="g"'}><td>${esc(L.NAME[k])}</td>${ms.map(m => zelle(k, m)).join('')}<td class="sum">${z0(ms.reduce((s, m) => s + f(m), 0))}</td><td>${v === null ? '–' : z0(v)}</td>${vj ? `<td>${z0(schnitt(j - 1, f))}</td>` : ''}</tr>`; }
    }
    return h + `<tr class="s"><td>Ausgaben gesamt</td>${rest(aus)}</tr><tr class="s"><td>Übrig</td>${rest(m => ein(m) - aus(m))}</tr></tbody></table></div>`;
  },
  buchungen() {
    const f = S.f, l = treffer(), s = l.reduce((a, x) => a + (f.k && x.p.length > 1 ? x.p.filter(p => p[0] === f.k).reduce((q, p) => q + p[1], 0) : x.r.b), 0);
    return `<div class="felder"><label>Suchen<input id="fq" type="search" value="${esc(f.q)}" placeholder="Händler, Zweck, Notiz oder Betrag"></label><label>Kategorie<select id="fk"><option value="">Alle Kategorien</option>${opt(f.k)}</select></label><label>Zeitraum<select id="fm"><option value="">Ganzes Jahr ${jahr()}</option>${monate(jahr()).map(m => `<option value="${m}"${m === f.m ? ' selected' : ''}>${mName(m)}</option>`).join('')}</select></label></div>
    <div class="reihe"><strong>${l.length} ${l.length === 1 ? 'Buchung' : 'Buchungen'}, Summe ${eur2(s)}</strong>${f.k !== 's2' ? '<button class="text" data-a="ung">Nur ungeklärte zeigen</button>' : ''}${f.q || f.k || f.m ? '<button class="text" data-a="leer">Filter aufheben</button>' : ''}${dl ? '<button class="rechts" data-a="csv">Liste als CSV</button>' : ''}</div>
    <div style="margin-top:8px">${l.slice(0, S.n).map(x => zeile(x, f.k)).join('') || '<p style="margin-top:16px">Keine Buchung passt zu diesem Filter.</p>'}</div>${l.length > S.n ? `<p style="margin-top:14px"><button data-a="mehr">Weitere ${Math.min(100, l.length - S.n)} anzeigen</button></p>` : ''}`;
  },
  eintragen() {
    const j = jahr(), bud = budget(j), pk = Object.entries(D.pakete || {}).filter(([, d]) => d.art === 'import').sort((a, b) => a[1].am < b[1].am ? 1 : -1), rg = Object.entries(D.regeln), l = B.find(x => x.r.q === 'g'), lk = B.find(x => x.r.q === 'k');
    let h = `<h2 style="margin-top:0">Export der Sparkasse einlesen</h2><p><strong>Die Datei wird nur auf diesem Gerät gelesen und nirgends hochgeladen.</strong> Gespeichert werden die Buchungen daraus, verschlüsselt.</p><p>Im Online-Banking bei den Umsätzen „CSV-CAMT“ exportieren, für Girokonto und Kreditkarte getrennt. Doppelte Buchungen erkennt das Haushaltsbuch, der Zeitraum darf sich also überschneiden.</p><p><strong>PayPal-Bericht:</strong> Du kannst ihn hier mit auswählen. Er ergänzt nur Namen und Kategorien bei ungeklärten PayPal-Abbuchungen und legt keine Buchungen an.</p>
    <p class="leise">Letzte Buchung Girokonto: ${l ? tag(l.r.d) + l.r.d.slice(0, 4) : '–'} · Kreditkarte: ${lk ? tag(lk.r.d) + lk.r.d.slice(0, 4) : '–'}</p>
    <div class="drop" id="drop"><label for="datei" style="margin-bottom:8px;color:var(--ink)">CSV-Dateien hierher ziehen oder auswählen</label><input type="file" id="datei" accept=".csv,.CSV,text/csv" multiple>${Tor.demo ? '<p style="margin:12px 0 0"><button data-a="beispiel">Beispiel-Export einlesen</button></p>' : ''}</div><div id="vorschau">${vorschau()}</div>`;
    h += `<h2>Ausgabe oder Einnahme von Hand</h2><p>Für alles, was auf keinem Konto auftaucht. Kartenzahlungen kommen mit dem nächsten Export.</p><form id="hand"><div class="felder"><label>Datum<input type="date" id="hd" required></label><label>Betrag in Euro<input id="hb" inputmode="decimal" placeholder="12,50" required></label><label>Wofür<input id="hh" maxlength="60" placeholder="Wochenmarkt" required></label><label>Kategorie<select id="hk">${opt('a1', false)}</select></label></div><label class="haken"><input type="checkbox" id="hbar" checked> Mit abgehobenem Bargeld bezahlt (wird bei „Bargeld“ abgezogen)</label><button class="voll">Eintragen</button></form>`;
    h += `<h2>Monatsbudgets ${j}</h2><p>Leere Felder haben kein Budget. Ohne eigene Werte gelten die des Vorjahres.</p><div class="budgets">${L.GRUPPEN.slice(1).flatMap(g => g.kat).filter(([k]) => k !== 'g2' && k !== 's2').map(([k, n]) => { const v = schnitt(j, m => w(m, k)) ?? schnitt(j - 1, m => w(m, k)); return `<label>${esc(n)}<input id="b-${k}" data-bud="${k}" inputmode="numeric" value="${bud[k] ? nf0.format(bud[k]) : ''}" placeholder="${v === null ? '' : 'Ø ' + nf0.format(v)}"></label>`; }).join('')}</div>`;
    if (rg.length) h += `<h2>Gelernte Regeln</h2>${rg.map(([i, r]) => `<div class="kat reihe" style="padding:6px 4px"><span>${esc(r.h)} → <b>${esc(L.NAME[r.k])}</b></span><button class="text rechts" data-a="regelweg" data-i="${esc(i)}">Entfernen</button></div>`).join('')}`;
    if (pk.length) h += `<h2>Eingelesene Exporte</h2>${pk.map(([i, d]) => `<div class="kat reihe" style="padding:6px 4px"><span>${esc(d.name)}<br><span class="leise">${(d.rows || []).length} Buchungen, eingelesen am ${esc(tag(d.am) + d.am.slice(0, 4))}</span></span><button class="text rechts" data-a="impweg" data-i="${esc(i)}">Rückgängig machen</button></div>`).join('')}`;
    return h;
  },
  auswertung,
  sicherheit: () => Tor.ansicht(),
};
function treffer() {
  const f = S.f, j = String(jahr()), q = f.q.trim().toLowerCase();
  return B.filter(x => (f.m ? x.mo === f.m : x.mo.startsWith(j)) && (!f.k || x.p.some(p => p[0] === f.k)) && (!q || (x.r.h + ' ' + (x.r.z || '') + ' ' + x.n + ' ' + nf2.format(x.r.b) + ' ' + L.NAME[x.k]).toLowerCase().includes(q)));
}
function vorschau() {
  if (!imp) return '';
  if (imp.fehler) return `<div class="hinweis">${esc(imp.fehler)}</div>`;
  const n = imp.neu.length, u = imp.neu.filter(r => r.k === 's2').length, p = imp.paypal, pl = p ? p.l : [], pe = pl.filter(x => x.k !== 's2').length;
  const liste = l => `<div class="posten">${l.map(([d, h, k, b]) => `<div class="b" style="grid-template-columns:56px minmax(0,1fr) auto"><span>${tag(d)}</span><span class="wer">${esc(h)}<small>${esc(k)}</small></span><span class="bt">${eur2(b)}</span></div>`).join('')}</div>`;
  let h = '<div class="hinweis" style="border-color:var(--gut)"><div>';
  if (imp.bank) h += `<strong>${n ? n + (n === 1 ? ' neue Buchung' : ' neue Buchungen') + ' gefunden' : 'Keine neuen Buchungen'}</strong><br>${imp.bekannt} waren schon da.${imp.vorgemerkt ? ` ${imp.vorgemerkt} sind erst vorgemerkt und kommen beim nächsten Export.` : ''}${imp.alt ? ` ${imp.alt} liegen vor ${START}.` : ''}${n ? ` ${n - u} sind einsortiert, ${u} bleiben ungeklärt.` : ''}${imp.kkfehlt ? '<br>Darin steckt eine Kreditkartenabrechnung. Lies auch den Export der Kreditkarte ein, sonst fehlen diese Ausgaben.' : ''}${p ? '<br><br>' : ''}`;
  if (p) h += `<strong>PayPal-Bericht: ${pl.length ? pl.length + (pl.length === 1 ? ' ungeklärte Abbuchung' : ' ungeklärte Abbuchungen') + ' erkannt' : 'keine weitere Abbuchung erkannt'}</strong><br>${pl.length ? `${pe} einsortiert${pl.length > pe ? `, ${pl.length - pe} nur mit Namen ergänzt` : ''}. ` : ''}Neue Buchungen entstehen daraus nicht.${p.ohneRef ? `<br>Bei ${p.ohneRef} ungeklärten ${p.ohneRef === 1 ? 'Abbuchung' : 'Abbuchungen'} fehlt die Belegnummer. Lies dafür den Sparkassen-Export dieses Zeitraums noch einmal ein, doppelt gezählt wird dabei nichts.` : ''}${p.fremd ? `<br>${p.fremd} ${p.fremd === 1 ? 'steht' : 'stehen'} nicht in diesem Bericht. Sie liefen über ein anderes PayPal-Konto oder liegen außerhalb des Zeitraums.` : ''}`;
  h += `</div>${n || pl.length ? '<span class="reihe"><button data-a="impnein">Verwerfen</button><button class="voll" data-a="impja" id="impja">Übernehmen</button></span>' : ''}</div>`;
  if (pl.length) h += `<p class="leise" style="margin:14px 0 0">Aus dem PayPal-Bericht ergänzt</p>` + liste(pl.map(x => [x.r.d, x.h || x.r.h, L.NAME[x.k] + (x.n ? ' · ' + x.n : ''), x.r.b]));
  if (n) h += (pl.length ? '<p class="leise" style="margin:14px 0 0">Neue Buchungen</p>' : '') + liste(imp.neu.slice(-12).reverse().map(r => [r.d, r.h, L.NAME[r.k], r.b]));
  return h;
}
/* ---------- Anzeige ---------- */
let wartet = false;
function zeig(sofort) {
  $('jahre').innerHTML = jahre().map(j => `<button data-a="jahr" data-j="${j}" aria-pressed="${j === jahr()}">${j}</button>`).join('');
  for (const a of document.querySelectorAll('nav a')) a.getAttribute('href') === '#' + S.v ? (a.setAttribute('aria-current', 'page'), a.parentElement.scrollLeft = a.offsetLeft - a.parentElement.offsetLeft - 40) : a.removeAttribute('aria-current');
  if (!bereit) { if (fehler) main.innerHTML = `<div class="hinweis">${esc(fehler)}</div>`; return; }
  const f = document.activeElement, tippt = f && main.contains(f) && /INPUT|SELECT|TEXTAREA/.test(f.tagName);
  if (tippt && !sofort) { wartet = true; return; }
  wartet = false;
  const id = f && main.contains(f) ? f.id : '', pos = tippt && f.type === 'search' ? f.selectionStart : null, werte = {};
  for (const e of main.querySelectorAll('#hand input,#hand select,#plan input,#plan select,#sich input:not([type=file])')) werte[e.id] = e.type === 'checkbox' ? e.checked : e.value;
  $('tipp').hidden = true; main.innerHTML = A[S.v]();
  for (const i in werte) { const e = $(i); if (e) e.type === 'checkbox' ? e.checked = werte[i] : e.value = werte[i]; }
  if ($('hd') && !$('hd').value) $('hd').value = heute();
  if (id && $(id)) { $(id).focus({ preventScroll: true }); if (pos !== null) $(id).setSelectionRange(pos, pos); }
}
main.addEventListener('focusout', () => setTimeout(() => { if (wartet) zeig(); }, 0));
let mt; const melde = t => { $('meldung').textContent = t; clearTimeout(mt); mt = setTimeout(() => $('meldung').textContent = '', 5000); };
async function sichere(f, ok) {
  if (!db) return melde('Speichern ist gerade nicht möglich.');
  try { const st = await f(); if (ok) melde(ok + (st === 'vorgemerkt' ? '. Wird gesendet, sobald wieder Internet da ist.' : '')); return true; } catch (e) {
    melde(e && e.code === 'permission-denied' ? 'Nicht gespeichert: Dieses Konto ist nicht freigeschaltet.' : 'Nicht gespeichert. Bitte noch einmal versuchen.'); return false;
  }
}
const finde = i => B.find(x => x.i === i);
async function aendere(i, neu) {
  const alt = D.aenderungen[i] || {}, o = { ...alt, ...neu, am: new Date().toISOString() };
  for (const k in o) if (o[k] === null || o[k] === '') delete o[k];
  return merke(i, o);
}
// Jede Änderung ist ein eigener Eintrag, damit sich zwei Geräte nicht in die Quere kommen
function merke(i, o, ok) {
  const ref = db && db.doc('aenderungen/' + i), e = { k: null, p: null, n: null, m: null, ...o };
  if (['k', 'p', 'n', 'm', 'h'].some(f => e[f])) D.aenderungen[i] = e; else delete D.aenderungen[i];
  rechne(); zeig(true);
  return sichere(() => D.aenderungen[i] ? ref.set(e) : ref.delete(), ok);
}
/* ---------- Bearbeiten ---------- */
let dx = null;
function dialog(i) {
  const x = finde(i); if (!x) return;
  dx = { i, teile: x.p.length > 1 && !x.r.bar ? x.p.map(p => [...p]) : null };
  dlg.innerHTML = `<h2 style="margin:0 0 6px;border:0">${esc(x.r.h)}</h2><p class="leise">${tag(x.r.d)}${x.r.d.slice(0, 4)} · ${eur2(x.r.b)}${x.r.z ? ' · ' + esc(x.r.z) : ''}</p>
  <div id="d-ein"><label>Kategorie<select id="d-k">${opt(x.k)}</select></label></div><div id="d-teile"></div>${x.r.bar ? '' : '<button class="text" data-a="teilen" id="d-tb">Auf mehrere Kategorien aufteilen</button>'}
  <div class="felder"><label>Zählt für Monat<input type="month" id="d-m" value="${x.mo}" min="${START}-01"></label><label>Notiz<input id="d-n" maxlength="120" value="${esc(x.n)}"></label></div>
  ${x.r.q === 'm' ? '' : `<label class="haken" id="d-rl"><input type="checkbox" id="d-r"> Alle Buchungen von „${esc(x.r.h)}“ so einsortieren, auch künftige</label>`}
  <div class="reihe" style="margin-top:14px"><button class="voll" data-a="dsave">Speichern</button><button data-a="dzu">Abbrechen</button>${x.r.q === 'm' ? '<button class="text rechts" data-a="dweg">Löschen</button>' : x.geaendert ? '<button class="text rechts" data-a="dreset">Zurücksetzen</button>' : ''}</div>`;
  teile(); dlg.showModal();
}
function teile() {
  const t = dx.teile, x = finde(dx.i); $('d-ein').hidden = !!t; if ($('d-rl')) $('d-rl').hidden = !!t; if ($('d-tb')) $('d-tb').textContent = t ? 'Nicht aufteilen' : 'Auf mehrere Kategorien aufteilen';
  if (!t) { $('d-teile').innerHTML = ''; return; }
  $('d-teile').innerHTML = t.map(([k, b], n) => `<div class="teil"><select data-tk="${n}" aria-label="Kategorie Teil ${n + 1}">${opt(k)}</select><input data-tb="${n}" inputmode="decimal" aria-label="Betrag Teil ${n + 1}" value="${nf2.format(Math.abs(b))}"><button data-a="tweg" data-n="${n}" aria-label="Teil ${n + 1} entfernen">×</button></div>`).join('') + `<div class="reihe"><button class="text" data-a="tneu">Weiterer Teil</button><span class="leise" id="d-rest"></span></div>`;
  rest(x);
}
const rest = x => { const r = L.rund(Math.abs(x.r.b) - dx.teile.reduce((a, t) => a + Math.abs(t[1] || 0), 0)); $('d-rest').textContent = r ? 'noch ' + eur2(r) + ' zu verteilen' : 'geht auf'; return r; };
dlg.addEventListener('input', e => { const t = e.target.dataset; if (t.tk !== undefined) dx.teile[t.tk][0] = e.target.value; if (t.tb !== undefined) { dx.teile[t.tb][1] = Math.abs(L.zahl(e.target.value) || 0) * Math.sign(finde(dx.i).r.b); rest(finde(dx.i)); } });
dlg.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, x = finde(dx.i);
  if (a === 'dzu') return dlg.close();
  if (a === 'kosave') return kontospeichern();
  if (a === 'teilen') { dx.teile = dx.teile ? null : [[x.k, x.r.b], ['s2', 0]]; return teile(); }
  if (a === 'tneu') { const r = L.rund(Math.abs(x.r.b) - dx.teile.reduce((s, t) => s + Math.abs(t[1]), 0)); dx.teile.push(['s2', Math.max(0, r) * Math.sign(x.r.b)]); return teile(); }
  if (a === 'tweg') { dx.teile.splice(+b.dataset.n, 1); if (dx.teile.length < 2) dx.teile = null; return teile(); }
  if (a === 'dreset') { dlg.close(); return merke(dx.i, {}, 'Zurückgesetzt'); }
  if (a === 'dweg') { dlg.close(); const i = dx.i; delete D.manuell[i]; rechne(); zeig(true); return sichere(() => db.doc('manuell/' + i).delete(), 'Gelöscht'); }
  if (a === 'dsave') {
    if (dx.teile && rest(x)) return melde('Die Teile ergeben noch nicht den ganzen Betrag.');
    const k = dx.teile ? null : $('d-k').value, m = $('d-m').value, regel = $('d-r')?.checked && !dx.teile, o = { p: dx.teile, n: $('d-n').value.trim(), m: m && m !== L.monat(x.r, k || x.k) ? m : null };
    dlg.close();
    if (regel) {
      const mk = L.merkmal(x.r), r = { m: mk, h: x.r.h, von: x.r.k, k, am: new Date().toISOString() }, id = rid(mk); D.regeln[id] = r;
      if (await sichere(() => db.doc('regeln/' + id).set(r))) await aendere(x.i, { ...o, k: null }); melde('Regel gemerkt');
    } else await aendere(x.i, { ...o, k: k && k !== x.r.k || k && D.regeln[rid(L.merkmal(x.r))] ? k : null });
  }
});
/* ---------- Bedienung ---------- */
const geh = v => { S.v = v; if (location.hash !== '#' + v) location.hash = v; zeig(true); scrollTo(0, 0); };
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (A[v] && v !== S.v) { S.v = v; zeig(true); scrollTo(0, 0); } });
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || dlg.contains(b)) return; const d = b.dataset;
  switch (d.a) {
    case 'jahr': { const j = +d.j, h = heute(); S.m = j === +h.slice(0, 4) ? h.slice(0, 7) : j < +h.slice(0, 4) ? j + '-12' : j + '-01'; S.f.m = ''; zeig(true); break; }
    case 'blatt': { let [j, m] = S.m.split('-').map(Number); m += +d.d; if (m < 1) { m = 12; j--; } if (m > 12) { m = 1; j++; } if (j >= START) S.m = j + '-' + p2(m); zeig(true); break; }
    case 'auf': S.auf[d.k] = !S.auf[d.k]; zeig(true); break;
    case 'alle': S.f = { q: '', k: d.k, m: d.m }; S.n = 100; geh('buchungen'); break;
    case 'zum': S.m = d.m; geh('monat'); break;
    case 'geh': geh(d.v); break;
    case 'ung': S.f.k = 's2'; zeig(true); break;
    case 'leer': S.f = { q: '', k: '', m: '' }; zeig(true); break;
    case 'mehr': S.n += 100; zeig(true); break;
    case 'dlg': dialog(d.i); break;
    case 'konto': kontodialog(); break;
    case 'wsel': W.sel = d.s; zeig(true); { const r = main.querySelector(`[data-s="${d.s}"]`); if (r) r.focus({ preventScroll: true }); } break;
    case 'wkat': W.f = d.k; zeig(true); scrollTo(0, 0); break;
    case 'planweg': { const i = d.i; delete D.planung[i]; zeig(true); sichere(() => db.doc('planung/' + i).delete(), 'Entfernt'); break; }
    case 'regelweg': delete D.regeln[d.i]; rechne(); zeig(true); sichere(() => db.doc('regeln/' + d.i).delete(), 'Regel entfernt'); break;
    case 'impweg': if (b.dataset.sicher) sichere(() => db.doc('pakete/' + d.i).delete(), 'Export entfernt'); else { b.dataset.sicher = 1; b.textContent = 'Wirklich entfernen?'; } break;
    case 'beispiel': lade([beispielExport()]); break;
    case 'impnein': imp = null; zeig(true); break;
    case 'impja': uebernimm(b); break;
    case 'pdfm': case 'pdfj': pdf(d.a === 'pdfj', b); break;
    case 'csv': exportiere(); break;
  }
});
main.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.kat) { const x = finde(t.dataset.kat), k = t.value, rg = D.regeln[rid(L.merkmal(x.r))]; t.blur(); aendere(x.i, { k: k === x.r.k && !rg ? null : k }).then(o => o && melde(x.r.h + ' → ' + L.NAME[k])); }
  else if (t.id === 'msel') { S.m = t.value; zeig(true); }
  else if (t.id === 'wf') { W.f = t.value; zeig(true); }
  else if (t.id === 'wz') { W.art = t.value[0]; if (W.art === 'm') W.rueck = +t.value.slice(1); W.sel = ''; zeig(true); }
  else if (t.id === 'wg') { W.gross = t.checked; zeig(true); }
  else if (t.id === 'fk') { S.f.k = t.value; S.n = 100; zeig(true); }
  else if (t.id === 'fm') { S.f.m = t.value; S.n = 100; zeig(true); }
  else if (t.id === 'datei') lade([...t.files]).then(() => { t.value = ''; });
  else if (t.dataset.bud) {
    const j = jahr(), v = L.zahl(t.value), werte = { ...budget(j) }; if (v > 0) werte[t.dataset.bud] = Math.round(v); else delete werte[t.dataset.bud];
    D.budgets[j] = { werte }; sichere(() => db.doc('budgets/' + j).set({ werte }), 'Budget gespeichert');
  }
});
let st; main.addEventListener('input', e => { if (e.target.id === 'fq') { S.f.q = e.target.value; S.n = 100; clearTimeout(st); st = setTimeout(() => zeig(true), 200); } });
main.addEventListener('submit', async e => {
  if (e.target.id === 'plan') {
    e.preventDefault(); const b = Math.abs(L.zahl($('pb').value)), k = $('pk').value, h = $('ph').value.trim(); if (!b) return melde('Bitte einen Betrag eingeben, zum Beispiel 1.200.');
    const i = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), r = { h, m: $('pm').value, k, b: L.istEin(k) || k === 'g2' ? b : -b, am: new Date().toISOString() };
    if (await sichere(() => db.doc('planung/' + i).set(r), h + ' eingeplant')) { D.planung[i] = r; $('ph').value = ''; $('pb').value = ''; document.activeElement.blur(); zeig(true); }
    return;
  }
  if (e.target.id !== 'hand') return;
  e.preventDefault(); const b = Math.abs(L.zahl($('hb').value)), k = $('hk').value, d = $('hd').value;
  if (!b) return melde('Bitte einen Betrag eingeben, zum Beispiel 12,50.'); if (d < AB) return melde('Das Haushaltsbuch beginnt am 1. Januar ' + START + '.');
  const plus = L.istEin(k) || k === 'g2', r = { d, b: plus ? b : -b, h: $('hh').value.trim(), z: '', k, q: 'm', bar: $('hbar').checked && !plus, am: new Date().toISOString() }, i = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (await sichere(() => db.doc('manuell/' + i).set(r), r.h + ' eingetragen')) { $('hb').value = ''; $('hh').value = ''; $('hh').focus(); }
});
for (const t of ['dragover', 'dragleave', 'drop']) main.addEventListener(t, e => { const z = e.target.closest?.('#drop'); if (!z) return; e.preventDefault(); z.classList.toggle('an', t === 'dragover'); if (t === 'drop') lade(e.dataTransfer.files); });
main.addEventListener('keydown', e => { if (e.target.dataset.a === 'wsel' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
main.addEventListener('toggle', e => { if (e.target.id === 'wtab') W.tab = e.target.open; }, true);
// Am Computer zeigt schon das Überfahren mit der Maus die Werte
main.addEventListener('pointermove', e => { const r = e.pointerType === 'mouse' && e.target.closest?.('.treff'), t = $('tipp'); if (!r) { t.hidden = true; return; } t.textContent = r.getAttribute('aria-label'); t.hidden = false; t.style.left = Math.min(e.clientX + 14, innerWidth - t.offsetWidth - 8) + 'px'; t.style.top = e.clientY + 16 + 'px'; });
main.addEventListener('pointerleave', () => { $('tipp').hidden = true; });
let breite = innerWidth; addEventListener('resize', () => { if (S.v === 'auswertung' && Math.abs(innerWidth - breite) > 4) { breite = innerWidth; zeig(); } });
/* ---------- Export der Bank ---------- */
// Belegnummern älterer Buchungen und der zuletzt gelesene PayPal-Bericht: gelten nur, solange die App offen ist
const REF = new Map(); let PP = null;
const einordnen = (r, lern) => { const m = L.merkmal(r), rg = D.regeln[rid(m)], g = lern.get(m); return rg ? rg.k : L.streng(r.h, r.z) || (g ? Object.entries(g).sort((a, b) => b[1] - a[1])[0][0] : L.nachRegeln(r.h, r.z, r.b)); };
// Ordnet nur ungeklärte PayPal-Abbuchungen zu, und nur bei gleicher Belegnummer und gleichem Betrag
function paypalZuordnen(lern) {
  const o = { l: [], fremd: 0, ohneRef: 0 };
  const alle = [...B.filter(x => x.bank.q === 'g' && x.p.length === 1 && x.k === 's2').map(x => ({ x, r: x.bank, ref: x.bank.ref || REF.get(x.i) })), ...imp.neu.filter(r => r.q === 'g' && r.k === 's2' && !r.p).map(r => ({ r, ref: r.ref }))];
  for (const { x, r, ref } of alle) {
    if (r.z !== 'PayPal' || r.b >= 0) continue;
    if (!ref) { o.ohneRef++; continue; }
    const t = PP.get(ref); if (!t || Math.abs(t.b + r.b) > .005) { o.fremd++; continue; }
    // Zahlungen an Privatpersonen: nur nach eigener Regel oder wenn frühere PayPal-Zahlungen an sie immer gleich einsortiert waren
    const y = { ...r, h: t.h }, frueher = t.privat && B.filter(b => b.r.z === 'PayPal' && b.k !== 's2' && b.p.length === 1 && L.merkmal(b.r) === L.merkmal(y)).map(b => b.k);
    let k = t.privat ? D.regeln[rid(L.merkmal(y))]?.k || (frueher.length > 1 && new Set(frueher).size === 1 ? frueher[0] : 's2') : einordnen(y, lern);
    if (k === 's2' && t.art && !t.privat) k = L.nachRegeln(t.h, t.art, r.b);
    if (k === 'n' || L.istEin(k)) k = 's2';
    const alt = x && D.aenderungen[x.i] || {}, h = t.h !== r.h ? t.h : null, n = alt.n || [t.art, t.hin].filter((s, i, a) => s && !s.startsWith(t.h) && a.indexOf(s) === i).join(', ').slice(0, 120);
    if (k === 's2' && (alt.h || r.h) === (h || r.h) && (alt.n || '') === n) continue;
    o.l.push({ i: x && x.i, r, h, k, n });
  }
  o.l.sort((a, b) => a.r.d < b.r.d ? 1 : -1); return o;
}
async function lade(dateien) {
  imp = { neu: [], bekannt: 0, alt: 0, vorgemerkt: 0, namen: [] };
  const vorhanden = B.map(x => x.bank).filter(r => r.q !== 'm'), lern = new Map();
  for (const x of B) { if (x.p.length > 1 || x.k === 's2' || x.k === 'u1' || /^PayPal ohne/.test(x.r.h)) continue; const m = L.merkmal(x.r); (lern.get(m) || lern.set(m, {}).get(m))[x.k] = (lern.get(m)[x.k] || 0) + 1; }
  for (const f of dateien) {
    const buf = await f.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder('windows-1252').decode(buf); }
    const pp = L.lesePaypal(t);
    if (pp?.ohneReferenz) { imp = { fehler: `Im PayPal-Bericht „${f.name}“ fehlt die Spalte „Bankreferenz“. Bitte bei PayPal vor dem Erstellen alle Berichtsfelder auswählen.` }; break; }
    if (pp) { PP = new Map([...(PP || []), ...pp.beleg]); imp.pp = true; continue; }
    const e = L.leseExport(t);
    if (!e) { imp = { fehler: `„${f.name}“ ist weder ein CSV-CAMT-Export der Sparkasse noch ein PayPal-Bericht.` }; break; }
    imp.bank = true;
    const n = L.neueZeilen(e.rows, [...vorhanden, ...imp.neu], AB);
    imp.bekannt += n.bekannt; imp.alt += n.alt; imp.vorgemerkt += e.vorgemerkt; imp.namen.push(f.name); if (e.quelle === 'k') imp.karte = true;
    for (const [a, r] of n.paare) if (r.ref && a.i) REF.set(a.i, r.ref);
    for (const r of n.neu) {
      r.k = einordnen(r, lern);
      const p = L.teile(r.h, r.z, r.b); if (p) r.p = p;
      if (/kreditkartenabrechnung/i.test(r.z)) imp.abr = true;
      imp.neu.push(r);
    }
  }
  if (imp.neu) { imp.kkfehlt = imp.abr && !imp.karte; if (PP) imp.paypal = paypalZuordnen(lern); }
  $('vorschau').innerHTML = vorschau();
}
async function uebernimm(b) {
  b.disabled = true; const t = Date.now().toString(36), am = new Date().toISOString(), rows = imp.neu.map((r, n) => ({ i: 'i' + t + '-' + n, ...r })), name = imp.namen.join(', '), pl = imp.paypal ? imp.paypal.l : [], l = [];
  for (let n = 0; n < rows.length; n += 700) l.push(['pakete/imp-' + t + '-' + n / 700, { art: 'import', name, am, rows: rows.slice(n, n + 700) }]);
  // PayPal: nur Name, Kategorie und Notiz zu vorhandenen Buchungen, nie eine eigene Buchung
  for (const x of pl) { const i = x.i || rows[imp.neu.indexOf(x.r)].i, alt = D.aenderungen[i] || {}; l.push(['aenderungen/' + i, { k: null, p: null, m: null, ...alt, h: x.h, n: x.n || null, ...(x.k === 's2' ? {} : { k: x.k }), am }]); }
  const text = [rows.length ? rows.length + ' Buchungen übernommen' : '', pl.length ? pl.length + ' PayPal-Abbuchungen ergänzt' : ''].filter(Boolean).join(', ');
  if (await sichere(() => db.schreibe(l), text)) { imp = null; if (rows.length) { S.m = rows[rows.length - 1].d.slice(0, 7); geh('monat'); } else zeig(true); } else b.disabled = false;
}
/* ---------- Ausgabe als Datei ---------- */
async function speichere(name, data) { try { await dl.save({ filename: name, data }); } catch (e) { if (e?.code !== 'declined') melde('Die Datei konnte hier nicht gespeichert werden. Am Computer im Browser klappt es.'); } }
function exportiere() { const q = s => '"' + String(s ?? '').replace(/"/g, '""').replace(/^([=+@-])/, "'$1") + '"'; speichere('Haushaltsbuch_' + jahr() + '.csv', '\uFEFF' + ['Datum;Monat;Händler;Zweck;Notiz;Kategorie;Betrag', ...treffer().flatMap(x => x.p.map(([k, b]) => [x.r.d, x.mo, q(x.r.h), q(x.r.z), q(x.n), q(L.NAME[k]), b.toFixed(2).replace('.', ',')].join(';')))].join('\r\n')); }
const skript = s => new Promise((ok, no) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = no; document.head.append(e); });
async function pdf(ganz, b) {
  if (!dl) return melde('PDF-Dateien lassen sich in dieser Ansicht nicht speichern.');
  b.disabled = true;
  try {
    if (!window.jspdf) { await skript('jspdf.js'); await skript('jspdf-tabelle.js'); }
    const doc = ganz ? pdfJahr() : pdfMonat();
    await speichere(ganz ? `Haushaltsbuch_Jahr_${jahr()}.pdf` : `Haushaltsbuch_${S.m}.pdf`, doc.output('blob'));
  } catch (e) { melde('Das PDF konnte nicht erstellt werden. Bitte noch einmal versuchen.'); }
  b.disabled = false;
}
const NAVY = [22, 50, 74], GRAU = [91, 100, 112], px = s => s.replace(/−/g, '-');
function kopf(doc, titel, unter) { const W = doc.internal.pageSize.getWidth(); doc.setFillColor(...NAVY).rect(14, 12, W - 28, 1.2, 'F'); doc.setFont('times', 'bold').setFontSize(20).setTextColor(...NAVY).text(titel, 14, 23); doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRAU).text(unter, 14, 28.5); }
function kennzahlen(doc, y, l) { const W = doc.internal.pageSize.getWidth() - 28, b = (W - 8) / 3; l.forEach(([n, v], i) => { const x = 14 + i * (b + 4); doc.setFillColor(242, 245, 248).rect(x, y, b, 15, 'F'); doc.setFillColor(...NAVY).rect(x, y, b, .8, 'F'); doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...GRAU).text(n, x + 3, y + 5.5); doc.setFont('times', 'bold').setFontSize(14).setTextColor(...NAVY).text(px(v), x + 3, y + 12); }); }
const tab = { theme: 'plain', styles: { font: 'helvetica', fontSize: 8.6, cellPadding: 1.25, textColor: [35, 39, 43], lineColor: [223, 227, 232], lineWidth: { bottom: .15 } }, headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' }, margin: { left: 14, right: 14 } };
const stand = () => 'Stand ' + heute().split('-').reverse().join('.');
function pdfMonat() {
  const m = S.m, e = ein(m), a = aus(m), doc = new jspdf.jsPDF(), bud = budget(jahr());
  kopf(doc, mName(m), 'Haushaltsbuch · ' + stand()); kennzahlen(doc, 32, [['Einnahmen', eur(e)], ['Ausgaben', eur(a)], [e >= a ? 'Übrig' : 'Fehlbetrag', eur(e - a)]]);
  let y = 52; const bk = Object.keys(L.NAME).filter(k => bud[k]);
  if (bk.length) { doc.autoTable({ ...tab, startY: y, head: [['Budget', 'ausgegeben', 'Budget', 'Stand']], body: bk.map(k => { const p = ampel(m, k); return [L.NAME[k], px(eur(p.x)), px(eur(p.g)), { content: px(p.t), styles: { fontStyle: 'bold', textColor: p.c === 'rot' ? [179, 51, 43] : p.c === 'knapp' ? [154, 100, 18] : [46, 125, 91] } }]; }), columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } }, didParseCell: h => { if (h.section === 'head' && (h.column.index === 1 || h.column.index === 2)) h.cell.styles.halign = 'right'; } }); y = doc.lastAutoTable.finalY + 6; }
  const body = []; for (const g of L.GRUPPEN) { const l = g.kat.map(x => x[0]).filter(k => SUM[m]?.[k]); if (!l.length) continue; body.push([{ content: g.name, styles: { fontStyle: 'bold', textColor: NAVY, fillColor: [242, 245, 248] } }, { content: px(eur(l.reduce((s, k) => s + w(m, k), 0))), styles: { fontStyle: 'bold', textColor: NAVY, fillColor: [242, 245, 248], halign: 'right' } }]); if (l.length > 1 || L.NAME[l[0]] !== g.name) for (const k of l) body.push(['   ' + L.NAME[k], { content: px(eur(w(m, k))), styles: { halign: 'right' } }]); }
  const klein = { ...tab, styles: { ...tab.styles, fontSize: 7.9, cellPadding: .95 } }, r = { content: 'Betrag', styles: { halign: 'right' } };
  doc.autoTable({ ...klein, startY: y, head: [['Kategorie', r]], body, margin: { left: 14, right: 109 } });
  const top = B.filter(x => x.mo === m && x.r.b < 0 && x.k !== 'n').sort((p, q) => p.r.b - q.r.b).slice(0, 15);
  doc.setPage(1); doc.autoTable({ ...klein, startY: y, head: [['Größte Ausgaben', '', r]], body: top.map(x => [tag(x.r.d), x.r.h.slice(0, 34), { content: px(eur2(x.r.b)), styles: { halign: 'right' } }]), margin: { left: 105, right: 14 }, columnStyles: { 0: { cellWidth: 12 } }, didParseCell: h => { if (h.section === 'head' && h.column.index === 0) h.cell.colSpan = 2; } });
  const u = B.filter(x => x.mo === m && x.p.some(p => p[0] === 's2')).length; if (u) doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRAU).text(`${u} Buchungen sind noch ungeklärt.`, 105, doc.lastAutoTable.finalY + 6);
  return doc;
}
function pdfJahr() {
  const j = jahr(), ms = monate(j), doc = new jspdf.jsPDF({ orientation: 'landscape' }), E = ms.reduce((s, m) => s + ein(m), 0), U = ms.reduce((s, m) => s + aus(m), 0), bud = budget(j);
  kopf(doc, 'Haushaltsbuch ' + j, 'Alle Beträge in Euro · ' + stand()); kennzahlen(doc, 32, [['Einnahmen', eur(E)], ['Ausgaben', eur(U)], [E >= U ? 'Übrig' : 'Fehlbetrag', eur(E - U)]]);
  const reihe = (n, f, s, k) => { const v = schnitt(j, f); return [{ content: n, styles: s }, ...ms.map(m => ({ content: px(z0(f(m))), styles: { ...s, ...(k && bud[k] && f(m) > bud[k] + .5 ? { textColor: [179, 51, 43], fontStyle: 'bold' } : {}) } })), { content: px(z0(ms.reduce((q, m) => q + f(m), 0))), styles: { ...s, fontStyle: 'bold' } }, { content: v === null ? '–' : px(z0(v)), styles: s }]; };
  const G = { fontStyle: 'bold', textColor: NAVY, fillColor: [242, 245, 248] }, body = [];
  for (const g of L.GRUPPEN) { const l = g.kat.map(x => x[0]).filter(k => ms.some(m => SUM[m]?.[k])); if (!l.length) continue; if (l.length > 1) { body.push(reihe(g.name, m => l.reduce((s, k) => s + w(m, k), 0), G)); for (const k of l) body.push(reihe('   ' + L.NAME[k], m => w(m, k), {}, k)); } else body.push(reihe(L.NAME[l[0]], m => w(m, l[0]), G, l[0])); }
  body.push(reihe('Ausgaben gesamt', aus, G), reihe('Übrig', m => ein(m) - aus(m), G));
  doc.autoTable({ ...tab, startY: 51, styles: { ...tab.styles, fontSize: 7, cellPadding: { top: .55, bottom: .55, left: .8, right: .8 }, halign: 'right' }, head: [['Kategorie', ...KURZ, 'Summe', 'Ø']], body, columnStyles: { 0: { halign: 'left', cellWidth: 58 } }, didParseCell: h => { if (h.column.index === 0) h.cell.styles.halign = 'left'; }, margin: { left: 14, right: 14, bottom: 8 } });
  return doc;
}
/* ---------- Start ---------- */
dlg.addEventListener('close', () => { if (wartet) zeig(true); });
// Erst nach dem Entschlüsseln aufgerufen, siehe tor.js
window.Haushaltsbuch = { start(speicher) {
  db = speicher; const v = location.hash.slice(1); if (A[v]) S.v = v; let erst = true;
  const uhr = setTimeout(() => { if (!bereit) main.innerHTML = '<p>Die Datenbank ist noch nicht erreichbar. Sobald die Verbindung steht, erscheinen die Buchungen von selbst.</p>'; }, 12000);
  for (const c of ['einstellungen', 'aenderungen', 'regeln', 'budgets', 'manuell', 'planung', 'pakete']) db.abonniere(c, s => {
    const o = {}; for (const x of s.docs) o[x.id] = x.data();
    if (c === 'einstellungen') { L.einstellen(o.haushalt); KONTO = o.konto || null; } else D[c] = o;
    if (!D.pakete) return; clearTimeout(uhr); bereit = true; rechne();
    if (erst) { erst = false; if (!SUM[S.m]) S.m = Object.keys(SUM).filter(m => m <= S.m).sort().pop() || S.m; }
    if (dlg.open) wartet = true; else zeig();
  });
  return { zeig, melde };
} };
}
Tor.start();
