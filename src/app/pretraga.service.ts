import { httpResource } from '@angular/common/http';
import { Service, computed, inject } from '@angular/core';
import { PodesavanjaService } from './podesavanja.service';
import { DanPretrage, pripremi } from './pretraga';

/**
 * Indeks svega objavljenog, na izabranom jeziku. Ubacuje ga samo strana za pretragu, pa se učitava
 * tek kad se ona otvori; posle toga ostaje u memoriji, da povratak sa vesti ne učitava ponovo.
 */
@Service()
export class PretragaService {
  private readonly podesavanja = inject(PodesavanjaService);

  readonly indeks = httpResource<DanPretrage[]>(() => (this.podesavanja.jezik() === 'en' ? 'data/en/pretraga.json' : 'data/pretraga.json'));
  readonly stavke = computed(() => (this.indeks.hasValue() ? pripremi(this.indeks.value()) : []));
}
