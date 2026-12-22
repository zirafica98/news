// Pretraga kroz sva izdanja, bez servera. Indeks pravi scripts/pretraga.mjs.

export type TipStavke = 'vest' | 'novo' | 'kratka' | 'istrazivanje' | 'ideja' | 'tema' | 'snimak';

export interface StavkaPretrage {
  tip: TipStavke;
  /** Mesto u izdanju; imaju ga samo vest i novo, jer jedine imaju svoju stranu. */
  broj?: number;
  naslov: string;
  tekst: string;
  /** Kratke vesti i snimci nemaju svoju stranu, nego vode na izvor. */
  url?: string;
}

export interface DanPretrage {
  datum: string;
  stavke: StavkaPretrage[];
}

export interface PripremljenaStavka extends StavkaPretrage {
  kljuc: string;
  datum: string;
  /** Naslov i tekst svedeni za poređenje. */
  trazi: string;
}

/** Deo teksta za prikaz; `pogodak` se ističe. */
export interface DeoTeksta {
  tekst: string;
  pogodak: boolean;
}

/** Velika i mala slova, č/ć/š/ž i đ/dj/d: sve isto za pretragu. */
function svedi(tekst: string): string {
  return tekst
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ|dj/g, 'd');
}

/** Svedene reči razdvojene jednim razmakom: „GPT-6 Astra“ → „gpt 6 astra“. */
function reci(tekst: string): string {
  return svedi(tekst)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Delovi upita razdvojeni razmakom. „gpt-6“ ostaje celina („gpt 6“), da ne nađe svaku šesticu. */
function deloviUpita(upit: string): string[] {
  return upit.split(/\s+/).map(reci).filter(Boolean);
}

/** Od dva slova ili cifre naviše; jedno slovo bi našlo skoro sve. */
export function upitJeDovoljan(upit: string): boolean {
  return deloviUpita(upit).join('').length >= 2;
}

/** Jednom, kad se indeks učita: spljošti dane u stavke, najnovije prvo, i svede tekst. */
export function pripremi(dani: readonly DanPretrage[]): PripremljenaStavka[] {
  return [...dani]
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .flatMap((dan) =>
      dan.stavke.map((s, i) => ({ ...s, datum: dan.datum, kljuc: `${dan.datum}-${i}`, trazi: ` ${reci(s.naslov)} ${reci(s.tekst)}` })),
    );
}

/** Stavke u kojima neka reč počinje svakim delom upita. Redosled ostaje: od najnovijih. */
export function pretrazi(stavke: readonly PripremljenaStavka[], upit: string): PripremljenaStavka[] {
  if (!upitJeDovoljan(upit)) return [];
  const delovi = deloviUpita(upit).map((d) => ` ${d}`);
  return stavke.filter((s) => delovi.every((d) => s.trazi.includes(d)));
}

/** Deli tekst na obične i pogođene reči, za isticanje u rezultatima. */
export function istakni(tekst: string, upit: string): DeoTeksta[] {
  const trazene = deloviUpita(upit).flatMap((d) => d.split(' '));
  const delovi: DeoTeksta[] = [];
  let kraj = 0;
  for (const m of tekst.matchAll(/[\p{L}\p{N}\p{M}]+/gu)) {
    const rec = svedi(m[0]);
    if (!trazene.some((t) => rec.startsWith(t))) continue;
    if (m.index > kraj) delovi.push({ tekst: tekst.slice(kraj, m.index), pogodak: false });
    delovi.push({ tekst: m[0], pogodak: true });
    kraj = m.index + m[0].length;
  }
  if (kraj < tekst.length) delovi.push({ tekst: tekst.slice(kraj), pogodak: false });
  return delovi;
}

/** Isečak oko prvog pogotka (ili početak teksta), sečen na granici reči. */
export function isecak(tekst: string, upit: string, duzina = 180): string {
  if (tekst.length <= duzina) return tekst;
  const delovi = istakni(tekst, upit);
  const prvi = delovi.findIndex((d) => d.pogodak);
  const mesto = prvi < 0 ? 0 : delovi.slice(0, prvi).reduce((n, d) => n + d.tekst.length, 0);

  let od = 0;
  if (mesto > duzina / 2) od = tekst.lastIndexOf(' ', mesto - duzina / 3) + 1;
  let doo = tekst.length;
  if (od + duzina < tekst.length) {
    const razmak = tekst.lastIndexOf(' ', od + duzina);
    doo = razmak > mesto ? razmak : od + duzina;
  }
  return `${od > 0 ? '…' : ''}${tekst.slice(od, doo)}${doo < tekst.length ? '…' : ''}`;
}
