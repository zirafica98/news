import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { putanjaSekcije } from '../izdanje-ruta';
import { formatDatum } from '../izdanje.model';
import { PodesavanjaService } from '../podesavanja.service';
import { DeoTeksta, PripremljenaStavka, isecak, istakni, pretrazi, upitJeDovoljan } from '../pretraga';
import { PretragaService } from '../pretraga.service';

const PO_STRANI = 40;
/** Koliko se čeka posle poslednjeg slova pre upisa upita u adresu. */
const PAUZA_MS = 250;

/** Pretraga kroz sva izdanja: /search?q=sonnet. */
@Component({
  selector: 'app-pretraga-page',
  imports: [RouterLink, NgTemplateOutlet],
  template: `
    <h1 class="pt-8 text-2xl font-semibold text-white">{{ t('nav.pretraga') }}</h1>

    <search>
      <form (submit)="$event.preventDefault(); upisiUAdresu()">
        <label for="pretraga-upit" class="mt-2 block text-sm text-slate-400">{{ t('pretraga.opis') }}</label>
        <!-- text-base: ispod 16px iPhone zumira stranu kad se polje otvori. -->
        <input
          #polje
          id="pretraga-upit"
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          [value]="upit()"
          (input)="kucanje(polje.value)"
          [placeholder]="t('pretraga.primer')"
          class="mt-3 w-full rounded-xl border border-slate-600 bg-slate-900/60 px-4 py-2.5 text-base text-white placeholder:text-slate-400 focus:border-amber-400 focus:outline-2 focus:outline-amber-400"
        />
      </form>
    </search>

    <!-- Uvek u DOM-u, da čitač ekrana pročita svaku promenu. -->
    <p role="status" class="mt-4 text-sm text-slate-400">{{ poruka() }}</p>

    @if (servis.indeks.error()) {
      <div role="alert" class="py-10 text-center">
        <p class="text-slate-300">{{ t('pretraga.greska') }}</p>
        <button type="button" (click)="servis.indeks.reload()" class="mt-4 rounded-xl bg-slate-800 px-4 py-2 font-medium text-white hover:bg-slate-700">
          {{ t('pretraga.ponovo') }}
        </button>
      </div>
    } @else if (prikazani().length) {
      <ul class="mt-3 space-y-2">
        @for (r of prikazani(); track r.stavka.kljuc) {
          <li>
            @if (r.stavka.url; as url) {
              <a [href]="url" target="_blank" rel="noopener" [class]="klasaKartice"><ng-container [ngTemplateOutlet]="sadrzaj" [ngTemplateOutletContext]="{ $implicit: r }" /></a>
            } @else {
              <a [routerLink]="r.putanja" [class]="klasaKartice"><ng-container [ngTemplateOutlet]="sadrzaj" [ngTemplateOutletContext]="{ $implicit: r }" /></a>
            }
          </li>
        }
      </ul>
      @if (rezultati().length > prikazani().length) {
        <button type="button" (click)="prikaziJos()" class="mt-4 w-full rounded-xl border border-slate-600 px-4 py-2.5 font-medium text-slate-200 hover:border-slate-400 hover:text-white">
          {{ t('pretraga.jos', { n: rezultati().length - prikazani().length }) }}
        </button>
      }
    }

    <ng-template #sadrzaj let-r>
      <span class="block text-xs text-slate-400">
        <time [attr.datetime]="r.stavka.datum">{{ datum(r.stavka.datum) }}</time> · {{ tIli('pretraga.tip.' + r.stavka.tip, r.stavka.tip) }}
      </span>
      <span class="mt-0.5 block font-medium leading-snug text-white">
        <ng-container [ngTemplateOutlet]="tekst" [ngTemplateOutletContext]="{ $implicit: r.naslov }" />
        @if (r.stavka.url) {
          <span aria-hidden="true"> ↗</span><span class="sr-only"> {{ t('pretraga.noviTab') }}</span>
        }
      </span>
      <span class="mt-1 block text-sm leading-relaxed text-slate-400">
        <ng-container [ngTemplateOutlet]="tekst" [ngTemplateOutletContext]="{ $implicit: r.tekst }" />
      </span>
    </ng-template>

    <ng-template #tekst let-delovi>
      @for (d of delovi; track $index) {
        @if (d.pogodak) {<mark class="bg-transparent font-semibold text-amber-400">{{ d.tekst }}</mark>} @else {{{ d.tekst }}}
      }
    </ng-template>
  `,
})
export class PretragaPage {
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly podesavanja = inject(PodesavanjaService);
  protected readonly servis = inject(PretragaService);
  protected readonly t = this.podesavanja.t;
  protected readonly tIli = this.podesavanja.tIli;
  protected readonly datum = (d: string) => formatDatum(d, this.podesavanja.lokal(), { day: 'numeric', month: 'long', year: 'numeric' });
  protected readonly klasaKartice = 'block rounded-2xl border border-slate-800/80 bg-slate-900/60 px-4 py-3 transition-colors hover:border-slate-600';

  private readonly polje = viewChild.required<ElementRef<HTMLInputElement>>('polje');

  protected readonly upit = signal('');
  protected readonly rezultati = computed(() => pretrazi(this.servis.stavke(), this.upit()));

  /** Koliko rezultata je otvoreno; novi upit kreće od početka. */
  private readonly granica = linkedSignal({ source: this.upit, computation: () => PO_STRANI });

  protected readonly prikazani = computed(() => {
    const upit = this.upit();
    return this.rezultati()
      .slice(0, this.granica())
      .map((stavka) => ({
        stavka,
        putanja: putanjaStavke(stavka),
        naslov: istakni(stavka.naslov, upit),
        tekst: istakni(isecak(stavka.tekst, upit), upit) satisfies DeoTeksta[],
      }));
  });

  protected readonly poruka = computed(() => {
    if (this.servis.indeks.error()) return '';
    if (!upitJeDovoljan(this.upit())) return this.t('pretraga.prazno');
    if (this.servis.indeks.isLoading()) return this.t('stanje.ucitavam');
    const n = this.rezultati().length;
    return n ? this.t('arhiva.rezultata', { n }) : this.t('arhiva.nemaRezultata', { upit: this.upit().trim() });
  });

  private tajmer?: ReturnType<typeof setTimeout>;
  /** Upit koji upravo ide u adresu; ne vraća se u polje, da ne pregazi slova otkucana u međuvremenu. */
  private uToku: string | null = null;

  constructor() {
    this.ruta.queryParamMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      const q = p.get('q') ?? '';
      if (q === this.uToku) return;
      clearTimeout(this.tajmer);
      this.upit.set(q);
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.tajmer));
    afterNextRender(() => {
      if (!this.upit()) this.polje().nativeElement.focus();
    });
  }

  protected kucanje(vrednost: string): void {
    this.upit.set(vrednost);
    clearTimeout(this.tajmer);
    this.tajmer = setTimeout(() => this.upisiUAdresu(), PAUZA_MS);
  }

  /** Zamenjuje trenutnu adresu, da „nazad“ ne prolazi kroz svako otkucano slovo. */
  protected upisiUAdresu(): void {
    clearTimeout(this.tajmer);
    const q = this.upit().trim();
    this.uToku = q;
    void this.router.navigate([], { relativeTo: this.ruta, queryParams: { q: q || null }, replaceUrl: true }).finally(() => {
      if (this.uToku === q) this.uToku = null;
    });
  }

  protected prikaziJos(): void {
    this.granica.update((n) => n + PO_STRANI);
  }
}

/** Vest i novo imaju svoju stranu; ostalo vodi na odgovarajući deo izdanja tog dana. */
function putanjaStavke({ tip, broj, datum }: PripremljenaStavka): string[] {
  switch (tip) {
    case 'vest':
      return ['/brief', datum, 'story', String(broj)];
    case 'novo':
      return ['/brief', datum, 'tool', String(broj)];
    case 'istrazivanje':
      return putanjaSekcije('istrazivanje', datum);
    case 'ideja':
      return putanjaSekcije('ideje', datum);
    case 'tema':
    case 'snimak':
      return putanjaSekcije('mreze', datum);
    case 'kratka':
      return putanjaSekcije('vesti', datum);
  }
}
