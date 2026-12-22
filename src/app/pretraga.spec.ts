import { DanPretrage, isecak, istakni, pretrazi, pripremi, upitJeDovoljan } from './pretraga';

const DANI: DanPretrage[] = [
  {
    datum: '2026-10-01',
    stavke: [
      { tip: 'vest', broj: 0, naslov: 'Izašao Claude Sonnet', tekst: 'Anthropic je objavio novi model.' },
      { tip: 'vest', broj: 1, naslov: 'Đorđe pravi čip', tekst: 'Žene i muškarci među šest inženjera.' },
    ],
  },
  {
    datum: '2026-12-01',
    stavke: [
      { tip: 'novo', broj: 0, naslov: 'Novi editor', tekst: 'Radi uz Sonnet i GPT-6.' },
      { tip: 'kratka', naslov: 'Cena 60 dolara za GPT', tekst: 'The Verge', url: 'https://example.com' },
    ],
  },
];

const nadji = (upit: string) => pretrazi(pripremi(DANI), upit).map((s) => s.naslov);

describe('pretraga', () => {
  it('nalazi reč u naslovu i u tekstu, iz svih izdanja, najnovije prvo', () => {
    expect(nadji('sonnet')).toEqual(['Novi editor', 'Izašao Claude Sonnet']);
  });

  it('ne razlikuje velika i mala slova', () => {
    expect(nadji('SONNET')).toEqual(nadji('sonnet'));
  });

  it.each(['čip', 'cip', 'Đorđe', 'djordje', 'dorde', 'zene', 'sest', 'medju', 'MEĐU'])('ne razlikuje naša slova: %s', (upit) => {
    expect(nadji(upit)).toEqual(['Đorđe pravi čip']);
  });

  it('traži sve reči upita, u bilo kom redosledu', () => {
    expect(nadji('sonnet claude')).toEqual(['Izašao Claude Sonnet']);
    expect(nadji('sonnet verge')).toEqual([]);
  });

  it('poredi početak reči, ne sredinu', () => {
    expect(nadji('son')).toHaveLength(2);
    expect(nadji('onnet')).toEqual([]);
  });

  it('„gpt-6“ je celina i ne nalazi „60 … GPT“', () => {
    expect(nadji('gpt-6')).toEqual(['Novi editor']);
  });

  it('prazan i prekratak upit ne vraćaju ništa', () => {
    for (const upit of ['', '   ', 'a', '--', ' ( ']) {
      expect(upitJeDovoljan(upit)).toBe(false);
      expect(nadji(upit)).toEqual([]);
    }
  });

  it('ističe pogođene reči, a tekst ostaje isti', () => {
    const delovi = istakni('Među nama, medju vama.', 'medju');
    expect(delovi.filter((d) => d.pogodak).map((d) => d.tekst)).toEqual(['Među', 'medju']);
    expect(delovi.map((d) => d.tekst).join('')).toBe('Među nama, medju vama.');
  });

  it('isečak dugog teksta sadrži pogodak', () => {
    const tekst = `${'uvod '.repeat(100)}Sonnet ${'kraj '.repeat(100)}`;
    const rezultat = isecak(tekst, 'sonnet');
    expect(rezultat).toContain('Sonnet');
    expect(rezultat.length).toBeLessThan(200);
    expect(rezultat.startsWith('…') && rezultat.endsWith('…')).toBe(true);
  });

  it('kratak tekst se ne seče', () => {
    expect(isecak('Kratko.', 'x')).toBe('Kratko.');
  });
});
