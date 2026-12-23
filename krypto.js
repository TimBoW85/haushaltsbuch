/* Verschlüsselung. Alles passiert auf diesem Gerät, der Anbieter der Datenbank bekommt nur das Ergebnis.
   Kennwort -> PBKDF2-SHA-256 -> öffnet den zufälligen Hauptschlüssel -> daraus je ein Schlüssel
   für die Inhalte (AES-256-GCM) und für die Namen der Einträge (HMAC-SHA-256). */
const Krypto = (() => {
  const RUNDEN = 600000, BLOCK = 512, te = new TextEncoder(), td = new TextDecoder('utf-8', { fatal: true }), sub = () => crypto.subtle;
  const zufall = n => crypto.getRandomValues(new Uint8Array(n));
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const vonB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const verbinde = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  const sauber = k => String(k).normalize('NFKC').trim().replace(/\s+/g, ' ');

  async function ausKennwort(kennwort, salz, runden) {
    const roh = await sub().importKey('raw', te.encode(sauber(kennwort)), 'PBKDF2', false, ['deriveKey']);
    return sub().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function verpacke(haupt, kennwort, kennung) {
    const salz = zufall(16), iv = zufall(12), k = await ausKennwort(kennwort, salz, RUNDEN);
    const c = new Uint8Array(await sub().encrypt({ name: 'AES-GCM', iv, additionalData: te.encode('schluessel|' + kennung) }, k, haupt));
    return { v: 1, kennung, runden: RUNDEN, salz: b64(salz), paket: b64(verbinde(iv, c)) };
  }
  async function entpacke(karte, kennwort) {
    if (karte?.v !== 1 || !(karte.runden >= 100000 && karte.runden <= 5000000)) throw Object.assign(new Error('Unbekanntes Format'), { code: 'format' });
    const p = vonB64(karte.paket), k = await ausKennwort(kennwort, vonB64(karte.salz), karte.runden);
    try { return new Uint8Array(await sub().decrypt({ name: 'AES-GCM', iv: p.subarray(0, 12), additionalData: te.encode('schluessel|' + karte.kennung) }, k, p.subarray(12))); }
    catch { throw Object.assign(new Error('Kennwort falsch'), { code: 'kennwort' }); }
  }
  // Die Arbeitsschlüssel lassen sich benutzen, aber von keinem Programm wieder auslesen
  async function schluessel(haupt, kennung) {
    const h = await sub().importKey('raw', haupt, 'HKDF', false, ['deriveKey']), art = i => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('haushaltsbuch|' + i) });
    return { kennung,
      inhalt: await sub().deriveKey(art('inhalt'), h, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
      name: await sub().deriveKey(art('name'), h, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']) };
  }
  async function neu(kennwort) { const haupt = zufall(32), kennung = b64(zufall(9)).replace(/[+/]/g, 'x'), karte = await verpacke(haupt, kennwort, kennung), s = await schluessel(haupt, kennung); haupt.fill(0); return { karte, s }; }
  async function oeffne(karte, kennwort) { const haupt = await entpacke(karte, kennwort), s = await schluessel(haupt, karte.kennung); haupt.fill(0); return s; }
  async function neuesKennwort(karte, alt, kennwort) { const haupt = await entpacke(karte, alt), k = await verpacke(haupt, kennwort, karte.kennung); haupt.fill(0); return k; }

  // Name eines Eintrags, zum Beispiel „pakete/2026-12“, wird zu einer nichtssagenden Zeichenfolge
  async function id(s, pfad) { const h = new Uint8Array(await sub().sign('HMAC', s.name, te.encode(pfad))); return b64(h.subarray(0, 18)).replace(/\+/g, '-').replace(/\//g, '_'); }
  // Inhalt mit Pfad verschlüsseln, vorher auf feste Blockgröße auffüllen, damit die Länge wenig verrät
  async function zu(s, eid, pfad, daten) {
    const j = te.encode(JSON.stringify({ p: pfad, d: daten })), voll = new Uint8Array(Math.ceil((j.length + 4) / BLOCK) * BLOCK), iv = zufall(12);
    new DataView(voll.buffer).setUint32(0, j.length); voll.set(j, 4);
    return verbinde(iv, new Uint8Array(await sub().encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(eid) }, s.inhalt, voll)));
  }
  async function auf(s, eid, u) {
    const voll = new Uint8Array(await sub().decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: te.encode(eid) }, s.inhalt, u.subarray(12)));
    return JSON.parse(td.decode(voll.subarray(4, 4 + new DataView(voll.buffer).getUint32(0))));
  }
  // Vorschlag: 20 Zeichen ohne verwechselbare Buchstaben, rund 99 Bit
  function vorschlag() { const Z = 'abcdefghjkmnpqrstuvwxyz23456789', o = []; while (o.length < 20) for (const x of zufall(40)) if (x < 248 && o.length < 20) o.push(Z[x % 31]); return o.join('').replace(/(.{4})(?=.)/g, '$1-'); }
  return { neu, oeffne, neuesKennwort, id, zu, auf, vorschlag, sauber, b64, vonB64 };
})();
