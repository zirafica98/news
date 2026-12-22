// Indeks za pretragu na sajtu (/search): sve stavke iz svih izdanja u jednom fajlu po jeziku.
//   public/data/pretraga.json      srpski
//   public/data/en/pretraga.json   engleski (za dan bez prevoda ide srpski tekst, kao i na samom sajtu)
// Pravi se iznova od svih izdanja, pa novo izdanje samo uđe na vrh. Pozivaju ga finalize.mjs i
// translate-digest.mjs; greška ovde se samo prijavi i nikad ne obara izdanje.
//
// Pokretanje: npm run pretraga

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DATA_DIR, paths, readJson } from './lib.mjs';

/**
 * Sve što se pretražuje u jednom izdanju. Oblik mora da prati DanPretrage iz src/app/pretraga.ts.
 * `broj` je mesto stavke u izdanju, isto kao u adresama /brief/DATUM/story/N i /brief/DATUM/tool/N.
 */
function stavkeIzdanja(iz) {
  const tekst = (...delovi) => delovi.flat().filter(Boolean).join(' ');
  return [
    ...(iz.vesti ?? []).map((v, broj) => ({ tip: 'vest', broj, naslov: v.naslov, tekst: tekst(v.staSeDesilo, v.zastoJeBitno) })),
    ...(iz.novo ?? []).map((n, broj) => ({ tip: 'novo', broj, naslov: n.naziv, tekst: tekst(n.opis, n.kakoProbati) })),
    ...(iz.kratkeVesti ?? []).map((v) => ({ tip: 'kratka', naslov: v.naslov, tekst: v.izvor, url: v.url })),
    ...(iz.istrazivanje ?? []).map((r) => ({ tip: 'istrazivanje', naslov: r.naslov, tekst: tekst(r.objasnjenje, r.zastoJeZanimljivo) })),
    ...(iz.ideje ?? []).map((i) => ({ tip: 'ideja', naslov: i.naziv, tekst: tekst(i.problem, i.ulogaAi) })),
    ...(iz.mreze?.teme ?? []).map((t) => ({ tip: 'tema', naslov: t.naslov, tekst: tekst(t.oCemuSePrica, t.glasovi) })),
    ...(iz.mreze?.snimci ?? []).map((s) => ({ tip: 'snimak', naslov: s.naslov, tekst: tekst(`${s.kanal}.`, s.opis), url: s.url })),
  ];
}

/** Neispravan fajl jednog dana ne sme da pokvari pretragu za sve ostale. */
async function ucitaj(fajl) {
  try {
    return await readJson(fajl, null);
  } catch (err) {
    console.error(`Pretraga: preskačem ${fajl} (${err.message})`);
    return null;
  }
}

async function napravi() {
  const datumi = (await readJson(paths.index, [])).map((e) => e.datum).sort().reverse();
  const sr = [];
  const en = [];
  for (const datum of datumi) {
    const srpsko = await ucitaj(paths.izdanje(datum));
    if (!srpsko) continue;
    const prevod = await ucitaj(join(DATA_DIR, 'en', `${datum}.json`));
    sr.push({ datum, stavke: stavkeIzdanja(srpsko) });
    en.push({ datum, stavke: stavkeIzdanja(prevod ?? srpsko) });
  }
  // Jedan dan po redu: bez uvlačenja je fajl manji, a git diff pokazuje samo novi dan.
  const json = (dani) => `[\n${dani.map((d) => JSON.stringify(d)).join(',\n')}\n]\n`;
  await writeFile(paths.pretraga, json(sr));
  await writeFile(paths.pretragaEn, json(en));
  console.log(`Pretraga: ${sr.length} izdanja, ${sr.reduce((n, d) => n + d.stavke.length, 0)} stavki.`);
}

/** Pravi oba indeksa. Vraća false ako nije uspelo; tada na sajtu ostaje prethodni indeks. */
export async function napraviPretragu() {
  try {
    await napravi();
    return true;
  } catch (err) {
    console.error(`Indeks za pretragu nije osvežen: ${err.message}`);
    return false;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!(await napraviPretragu())) process.exitCode = 1;
}
