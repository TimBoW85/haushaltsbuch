/* Zugang: Anmeldung, Familienkennwort, Gerät merken, Sperren, Sicherung. */
const Tor = (() => {
  const $ = i => document.getElementById(i), K = window.KONFIG || {}, demo = !!K.demo, VERZUG = 15 * 60e3, MIN = 14;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let ablage, konto = null, karte = null, s = null, sp = null, gemerkt = false, loginPw = '', imp = null, neuzeig = () => {}, melde = () => {}, zuletzt = Date.now(), auf = false;

  /* Gemerkter Schlüssel: liegt nur auf diesem Gerät und lässt sich nicht auslesen, nur benutzen */
  const geraet = (art, tu) => new Promise((ok, no) => { const r = indexedDB.open('haushaltsbuch-geraet', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onerror = () => no(r.error); r.onsuccess = () => { const db = r.result, t = db.transaction('k', art), q = tu(t.objectStore('k')); t.oncomplete = () => { db.close(); ok(q.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }; });
  const merkHolen = () => geraet('readonly', o => o.get('s')).catch(() => null), merken = () => geraet('readwrite', o => o.put(s, 's')), vergiss = () => geraet('readwrite', o => o.delete('s')).catch(() => {});
  const merkZeit = { get: () => { try { return localStorage.getItem('hb-sicherung') || ''; } catch { return ''; } }, set: v => { try { localStorage.setItem('hb-sicherung', v); } catch {} } };

  const FEHLER = { 'auth/invalid-credential': 'E-Mail-Adresse oder Passwort stimmt nicht.', 'auth/wrong-password': 'E-Mail-Adresse oder Passwort stimmt nicht.', 'auth/user-not-found': 'E-Mail-Adresse oder Passwort stimmt nicht.', 'auth/invalid-email': 'Die E-Mail-Adresse ist nicht vollständig.', 'auth/too-many-requests': 'Zu viele Versuche. Bitte ein paar Minuten warten.', 'auth/network-request-failed': 'Keine Verbindung zum Internet.', unavailable: 'Keine Verbindung zur Datenbank. Beim ersten Öffnen braucht dieses Gerät Internet.', 'permission-denied': 'Dieses Konto ist für das Haushaltsbuch nicht freigeschaltet.', kennwort: 'Das Familienkennwort stimmt nicht.', 'schon-da': 'Das Haushaltsbuch wurde gerade schon eingerichtet. Bitte die Seite neu laden.' };
  const text = e => FEHLER[e?.code] || 'Das hat nicht geklappt. Bitte noch einmal versuchen.' + (e?.code ? ' (' + e.code + ')' : '');
  const seite = h => { $('main').innerHTML = `<div class="tor">${h}<p id="tf" class="minus" role="alert"></p></div>`; $('main').querySelector('input')?.focus(); };
  const formular = (id, f) => $(id).addEventListener('submit', async e => { e.preventDefault(); const b = e.submitter || $(id).querySelector('button'), t = b.textContent; $('tf').textContent = ''; b.disabled = true; b.textContent = 'Einen Moment …'; try { await f(); } catch (x) { if ($('tf')) $('tf').textContent = text(x); } b.disabled = false; b.textContent = t; });

  function anmeldung() {
    seite(`<h2>Anmelden</h2><form id="fa"><label>E-Mail-Adresse<input type="email" id="ta" autocomplete="username" required></label><label>Passwort für dieses Konto<input type="password" id="tp" autocomplete="current-password" required></label><button class="voll">Anmelden</button></form><p><button class="text" id="tv">Passwort vergessen</button></p><p class="leise">Das ist noch nicht das Familienkennwort. Danach fragt das Haushaltsbuch im nächsten Schritt.</p>`);
    formular('fa', async () => { loginPw = $('tp').value; await ablage.anmelden($('ta').value.trim(), loginPw); });
    $('tv').onclick = async () => { const a = $('ta').value.trim(); if (!a) return $('tf').textContent = 'Bitte zuerst die E-Mail-Adresse eintragen.'; try { await ablage.vergessen(a); $('tf').textContent = 'Wenn es das Konto gibt, ist jetzt eine E-Mail unterwegs.'; } catch (e) { $('tf').textContent = text(e); } };
  }
  const pruefe = (a, b) => { const k = Krypto.sauber(a); if (k.length < MIN) return `Das Familienkennwort braucht mindestens ${MIN} Zeichen.`; if (k !== Krypto.sauber(b)) return 'Die beiden Eingaben sind nicht gleich.'; if (loginPw && k === Krypto.sauber(loginPw)) return 'Bitte ein anderes Kennwort als bei der Anmeldung nehmen. Das Anmeldepasswort kennt der Anbieter.'; return ''; };
  const merkFeld = `<label class="haken"><input type="checkbox" id="tm"> Auf diesem Gerät merken</label><p class="leise">Dann schützt nur die Bildschirmsperre dieses Geräts. Nur auf eigenen Geräten mit PIN oder Fingerabdruck ankreuzen.</p>`;
  function einrichten() {
    const v = Krypto.vorschlag();
    seite(`<h2>Familienkennwort festlegen</h2><p>Mit diesem Kennwort werden alle Buchungen verschlüsselt. Nur wer es kennt, kann sie lesen.</p><div class="hinweis"><strong>Niemand kann es zurücksetzen.</strong> Geht es verloren, sind die Daten verloren. Schreibt es auf Papier und legt es zu euren wichtigen Unterlagen.</div>
      <form id="fe"><label>Familienkennwort, Vorschlag oder ein eigenes<input id="t1" class="kw" value="${v}" autocomplete="off" autocapitalize="none" spellcheck="false" required></label><label>Zur Kontrolle vom Papier abtippen<input id="t2" class="kw" autocomplete="off" autocapitalize="none" spellcheck="false" required></label><label class="haken"><input type="checkbox" id="to" required> Das Kennwort steht auf Papier</label>${merkFeld}<button class="voll">Haushaltsbuch anlegen</button></form>`);
    formular('fe', async () => { const f = pruefe($('t1').value, $('t2').value); if (f) return $('tf').textContent = f; const m = $('tm').checked, n = await Krypto.neu($('t1').value); await ablage.neueKarte(n.karte); karte = n.karte; s = n.s; await oeffne(m); });
  }
  function kennwort() {
    seite(`<h2>Haushaltsbuch öffnen</h2>${demo ? `<div class="hinweis"><span>Das ist eine Testversion mit erfundenen Daten. Das Kennwort steht schon im Feld, es lautet <strong>${esc(K.demoKennwort)}</strong>.</span></div>` : ''}<form id="fk"><label>Familienkennwort<input id="t1" class="kw" type="${demo ? 'text' : 'password'}" value="${demo ? esc(K.demoKennwort) : ''}" autocomplete="off" autocapitalize="none" spellcheck="false" required></label>${demo ? '' : merkFeld}<button class="voll">Öffnen</button></form>${demo ? '' : `<p class="leise">Angemeldet als ${esc(konto?.email)}. <button class="text" id="tab">Abmelden</button></p>`}`);
    formular('fk', async () => { s = await Krypto.oeffne(karte, $('t1').value); await oeffne($('tm')?.checked); });
    if ($('tab')) $('tab').onclick = abmelden;
  }
  async function oeffne(m) {
    if (m) await merken().then(() => { gemerkt = true; }, () => {});
    loginPw = ''; auf = true; zuletzt = Date.now(); document.body.classList.remove('zu');
    $('main').innerHTML = '<p class="leise">Buchungen werden entschlüsselt …</p>';
    sp = Speicher(ablage, s, { stand: anzeige, fehler: e => { anzeige({ fehler: true }); melde(e?.code === 'permission-denied' ? FEHLER['permission-denied'] : 'Verbindung zur Datenbank verloren. Bitte die Seite neu laden.'); } });
    const a = Haushaltsbuch.start(sp); neuzeig = a.zeig; melde = a.melde;
  }
  function anzeige(x) { const e = $('stand'); if (!e) return; e.textContent = x.fehler ? 'Getrennt' : x.kaputt ? x.kaputt + ' Einträge nicht lesbar' : x.offen ? 'Wird gesendet …' : x.bestaetigt ? 'Aktuell' : 'Offline'; e.className = x.fehler || x.kaputt ? 'schlecht' : x.bestaetigt && !x.offen ? 'ok' : ''; }
  async function abmelden() { await vergiss(); try { await ablage.abmelden(); } catch {} location.reload(); }
  const sperren = async () => { await vergiss(); location.reload(); };

  async function start() {
    document.body.classList.add('zu');
    if (!window.crypto?.subtle) return seite('<h2>Nicht möglich</h2><p>Dieser Browser kann hier nicht verschlüsseln. Bitte die Adresse mit https:// in einem aktuellen Browser öffnen.</p>');
    if (demo) { const d = await Demo(); ablage = d.ablage; karte = d.karte; return kennwort(); }
    if (window.top !== window.self) return seite('<p>Das Haushaltsbuch lässt sich nicht in andere Seiten einbetten.</p>');
    if (!K.firebase?.apiKey || /EINTRAGEN/.test(JSON.stringify(K.firebase))) return seite('<h2>Noch nicht eingerichtet</h2><p>In der Datei <strong>config.js</strong> fehlen noch die Angaben aus Firebase.</p>');
    navigator.serviceWorker?.register('sw.js').catch(() => {}); navigator.storage?.persist?.().catch(() => {});
    ablage = Wolke(K.firebase); let wer;
    ablage.konto(async u => {
      if (wer !== undefined && wer === (u && u.uid)) return; if (wer) return location.reload(); wer = u && u.uid; konto = u;
      if (!u) return anmeldung();
      seite('<p class="leise">Einen Moment …</p>');
      try {
        karte = await ablage.karte(); if (!karte) return einrichten();
        const g = await merkHolen(); if (g && g.kennung === karte.kennung) { s = g; gemerkt = true; return oeffne(); }
        kennwort();
      } catch (e) { seite(`<h2>Nicht erreichbar</h2><p>${esc(text(e))}</p><p><button class="voll" id="tn">Noch einmal versuchen</button> <button class="text" id="tab">Abmelden</button></p>`); $('tn').onclick = () => location.reload(); $('tab').onclick = abmelden; }
    });
  }
  // Ohne „merken“ sperrt sich das Haushaltsbuch nach 15 Minuten ohne Bedienung
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { zuletzt = Date.now(); }, true);
  const waechter = () => { if (auf && !demo && !gemerkt && Date.now() - zuletzt > VERZUG) location.reload(); };
  setInterval(waechter, 20000); document.addEventListener('visibilitychange', waechter);

  /* ---------- Ansicht „Sicherheit“ ---------- */
  const tage = () => { const t = merkZeit.get(); return t ? Math.floor((Date.now() - Date.parse(t)) / 864e5) : null; };
  function ansicht() {
    const t = tage(), r = sp.roh(), b = r[0];
    return `<div id="sich"><h2 style="margin-top:0">Sicherung</h2><p>Die Datei ist mit eurem Familienkennwort verschlüsselt. Ihr könnt sie also auch in einer Cloud ablegen.</p><p class="leise">${t === null ? 'Auf diesem Gerät wurde noch keine Sicherung gemacht.' : t === 0 ? 'Letzte Sicherung: heute.' : `Letzte Sicherung: vor ${t} ${t === 1 ? 'Tag' : 'Tagen'}.`}</p><p><button class="voll" data-t="sichern">Sicherung herunterladen</button></p>
      <label for="sdatei">Sicherung oder Umzugsdatei einspielen</label><input type="file" id="sdatei" accept=".json,application/json">${einspielen()}
      <h2>Dieses Gerät</h2>${demo ? '<p class="leise">In der Testversion gibt es keine Anmeldung.</p>' : `<p>Angemeldet als ${esc(konto?.email)}. ${gemerkt ? 'Das Familienkennwort ist auf diesem Gerät gemerkt.' : 'Das Haushaltsbuch sperrt sich nach 15 Minuten ohne Bedienung.'}</p><div class="reihe">${gemerkt ? '' : '<button data-t="merken">Auf diesem Gerät merken</button>'}<button data-t="sperren">Jetzt sperren</button><button data-t="abmelden">Abmelden</button></div>`}
      <h2>Familienkennwort ändern</h2><form id="fw"><div class="felder"><label>Bisheriges Kennwort<input id="w0" type="password" autocomplete="off"></label><label>Neues Kennwort<input id="w1" class="kw" autocomplete="off" autocapitalize="none" spellcheck="false"></label><label>Neues Kennwort wiederholen<input id="w2" class="kw" autocomplete="off" autocapitalize="none" spellcheck="false"></label></div><button>Kennwort ändern</button> <button type="button" class="text" data-t="vorschlag">Vorschlag eintragen</button><p class="leise">Ältere Sicherungen lassen sich weiter nur mit dem alten Kennwort öffnen.</p></form>
      <h2>Das sieht der Betreiber der Datenbank</h2><p>${r.length} Einträge wie diesen. Weder Händler noch Beträge oder Monate sind zu erkennen.</p>${b ? `<pre>Name:   ${esc(b.i)}\nInhalt: ${esc(Krypto.b64(b.d.subarray(0, 180)))} …\nGröße:  ${b.d.length} Zeichen</pre>` : ''}</div>`;
  }
  function einspielen() {
    if (!imp) return '';
    if (imp.fehler) return `<div class="hinweis">${esc(imp.fehler)}</div>`;
    if (!imp.l) return `<form id="fi" class="hinweis"><label>Familienkennwort dieser Sicherung vom ${esc(imp.am)}<input type="password" id="ik" autocomplete="off" required></label><button class="voll">Öffnen</button></form>`;
    return `<div class="hinweis"><span><strong>${imp.zahl} Buchungen gefunden.</strong> Beim Einspielen werden alle jetzigen Einträge ersetzt, auch auf den anderen Geräten.</span><span class="reihe"><button data-t="impnein">Abbrechen</button><button class="voll" data-t="impja">Jetzt ersetzen</button></span></div>`;
  }
  const GRUPPEN = ['pakete', 'aenderungen', 'regeln', 'budgets', 'manuell', 'einstellungen', 'planung'];
  const gueltig = l => { if (!Array.isArray(l) || !l.length || !l.every(x => x && typeof x.p === 'string' && /^[a-z]+\/[\w.~:@+-]+$/.test(x.p) && GRUPPEN.includes(x.p.split('/')[0]) && x.d && typeof x.d === 'object')) throw 0; return l; };
  const zaehle = l => l.reduce((a, x) => a + (x.p.startsWith('pakete/') ? (x.d.rows || []).length : x.p.startsWith('manuell/') ? 1 : 0), 0);
  function sichere(name, daten) { const u = URL.createObjectURL(daten instanceof Blob ? daten : new Blob([daten], { type: name.endsWith('.csv') ? 'text/csv' : 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  const T = {
    async sichern() { const h = new Date().toISOString(); sichere('Haushaltsbuch-Sicherung_' + h.slice(0, 10) + '.json', JSON.stringify({ format: 'haushaltsbuch-sicherung', v: 1, am: h, karte, eintraege: sp.roh().map(x => ({ i: x.i, d: Krypto.b64(x.d) })) })); merkZeit.set(h); neuzeig(true); melde('Sicherung gespeichert'); },
    async merken() { try { await merken(); gemerkt = true; melde('Auf diesem Gerät gemerkt'); } catch { melde('Dieser Browser erlaubt das hier nicht.'); } neuzeig(true); },
    sperren, abmelden,
    vorschlag() { $('w1').value = Krypto.vorschlag(); $('w2').value = ''; },
    impnein() { imp = null; neuzeig(true); },
    async impja(b) { b.disabled = true; try { await sp.ersetze(imp.l); imp = null; melde('Eingespielt'); neuzeig(true); } catch (e) { b.disabled = false; melde(text(e)); } },
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) T[b.dataset.t](b); });
  document.addEventListener('change', async e => {
    if (e.target.id !== 'sdatei' || !e.target.files[0]) return;
    try {
      const j = JSON.parse(await e.target.files[0].text());
      if (j.format === 'haushaltsbuch-umzug') imp = { l: gueltig(j.eintraege), zahl: zaehle(j.eintraege) };
      else if (j.format === 'haushaltsbuch-sicherung' && j.karte && Array.isArray(j.eintraege)) imp = { j, am: j.am.slice(0, 10).split('-').reverse().join('.') };
      else throw 0;
    } catch { imp = { fehler: 'Das ist keine Sicherung dieses Haushaltsbuchs.' }; }
    neuzeig(true);
  });
  document.addEventListener('submit', async e => {
    if (e.target.id === 'fi') {
      e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true;
      try { const k = await Krypto.oeffne(imp.j.karte, $('ik').value), l = []; for (const x of imp.j.eintraege) l.push(await Krypto.auf(k, x.i, Krypto.vonB64(x.d))); imp = { l: gueltig(l), zahl: zaehle(l) }; neuzeig(true); }
      catch (x) { b.disabled = false; melde(x?.code === 'kennwort' ? FEHLER.kennwort : 'Die Datei ist beschädigt und lässt sich nicht einspielen.'); }
    }
    if (e.target.id === 'fw') {
      e.preventDefault(); const f = pruefe($('w1').value, $('w2').value); if (f) return melde(f);
      const b = e.target.querySelector('button'); b.disabled = true;
      try { const k = await Krypto.neuesKennwort(karte, $('w0').value, $('w1').value); await ablage.aendereKarte(k); karte = k; for (const i of ['w0', 'w1', 'w2']) $(i).value = ''; melde('Kennwort geändert. Bitte auch auf dem Papier ersetzen.'); } catch (x) { melde(text(x)); }
      b.disabled = false;
    }
  });
  return { start, ansicht, demo, sichere, sicherungAlt: () => !demo && (tage() === null || tage() > 30) };
})();
