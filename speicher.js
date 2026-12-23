/* Bindeglied zwischen App und Datenbank: die App sieht lesbare Einträge, die Datenbank nur Verschlüsseltes. */
function Speicher(ablage, s, melder = {}) {
  const M = new Map(), abos = [], kaputt = new Set(); let kette = Promise.resolve(), geladen = false;
  const gruppe = p => p.split('/')[0], klon = x => structuredClone(x);
  const sende = nur => { for (const a of abos) if (!nur || nur.has(a.c)) a.f({ docs: [...M.values()].filter(x => gruppe(x.p) === a.c).sort((x, y) => x.p < y.p ? -1 : 1).map(x => ({ id: x.p.split('/')[1], data: () => x.d })) }); };
  ablage.abonniere(n => {
    kette = kette.then(async () => {
      const dran = new Set();
      for (const { id, d } of n.neu) {
        const alt = M.get(id); if (alt && alt.u.length === d.length && alt.u.every((x, i) => x === d[i])) continue;
        try { const e = await Krypto.auf(s, id, d); M.set(id, { p: e.p, d: e.d, u: d }); kaputt.delete(id); dran.add(gruppe(e.p)); } catch { kaputt.add(id); }
      }
      for (const id of n.weg) { kaputt.delete(id); const x = M.get(id); if (x) { M.delete(id); dran.add(gruppe(x.p)); } }
      melder.stand?.({ bestaetigt: n.bestaetigt, offen: n.offen, kaputt: kaputt.size });
      if (!geladen) { if (!n.bestaetigt && !M.size) return; geladen = true; sende(); } else if (dran.size) sende(dran);
    }).catch(e => melder.fehler?.(e));
  }, e => melder.fehler?.(e));
  async function schreibe(l) { const o = []; for (const [pfad, d] of l) { const id = await Krypto.id(s, pfad); o.push({ id, d: d === null ? null : await Krypto.zu(s, id, pfad, klon(d)) }); } return ablage.schreibe(o); }
  return {
    doc: pfad => ({ set: d => schreibe([[pfad, d]]), delete: () => schreibe([[pfad, null]]) }),
    abonniere: (c, f) => { abos.push({ c, f }); if (geladen) sende(new Set([c])); },
    schreibe,
    alles: () => [...M.values()].map(x => ({ p: x.p, d: x.d })),
    roh: () => [...M].map(([i, x]) => ({ i, d: x.u })),
    // Ersetzt den ganzen Bestand, zum Beispiel beim Einspielen einer Sicherung
    async ersetze(l) { const da = new Set(l.map(x => x.p)); await schreibe(l.map(x => [x.p, x.d])); await schreibe([...M.values()].filter(x => !da.has(x.p)).map(x => [x.p, null])); },
  };
}
