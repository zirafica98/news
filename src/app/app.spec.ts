import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { PodesavanjaService } from './podesavanja.service';

describe('App', () => {
  beforeEach(async () => {
    // jsdom nema matchMedia, a traže ga tema i baner za instalaciju.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    })
      .compileComponents();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render tabs', async () => {
    TestBed.inject(PodesavanjaService).jezik.set('sr');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const tabs = [...compiled.querySelectorAll('header nav[aria-label="Delovi izdanja"] a')].map((a) => a.textContent?.trim());
    expect(tabs).toEqual(['Vesti', 'Istraživanje', 'Ideje', 'Mreže', 'Cene']);
  });

  it('pretraga je u zaglavlju', async () => {
    TestBed.inject(PodesavanjaService).jezik.set('sr');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('header a[aria-label="Pretraga"]')?.getAttribute('href')).toBe('/search');
  });
});
