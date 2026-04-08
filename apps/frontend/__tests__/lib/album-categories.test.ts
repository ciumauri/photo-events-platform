import {
  resetAlbumCategoryOptionsCache,
  setAlbumCategoryOptionsCacheForTests,
  getBackendCategoryForSlug,
  getCategoryLabel,
  fetchAlbumCategoryOptions,
  type AlbumCategoryOption,
} from '@/lib/album-categories';

/** Subconjunto representativo (mesma forma que GET /api/albums/categories). */
const SAMPLE: AlbumCategoryOption[] = [
  { value: 'casamento-civil', label: 'Casamento Civil', category: 'CASAMENTO' },
  { value: 'carnaval', label: 'Carnaval', category: 'FESTA' },
  { value: 'concerto', label: 'Concerto', category: 'FESTA' },
  { value: 'congresso', label: 'Congresso', category: 'CORPORATIVO' },
  { value: 'festival', label: 'Festival', category: 'FESTIVAL' },
  { value: 'festas', label: 'Festas', category: 'FESTA' },
  { value: 'futevolei', label: 'Futevôlei', category: 'FUTEBOL' },
  { value: 'beach-soccer', label: 'Beach Soccer', category: 'FUTEBOL' },
  { value: 'flag-football', label: 'Flag Football', category: 'FUTEBOL' },
  { value: 'orientacao', label: 'Orientação', category: 'CORRIDA' },
];

describe('Album Categories', () => {
  describe('cache e getBackendCategoryForSlug', () => {
    beforeEach(() => {
      resetAlbumCategoryOptionsCache();
      setAlbumCategoryOptionsCacheForTests(SAMPLE);
    });

    it('cada opção tem value, label e category', () => {
      SAMPLE.forEach((category) => {
        expect(category).toHaveProperty('value');
        expect(category).toHaveProperty('label');
        expect(category).toHaveProperty('category');
        expect(typeof category.value).toBe('string');
        expect(typeof category.label).toBe('string');
        expect(typeof category.category).toBe('string');
      });
    });

    it('mapeia slugs para o enum correto da API', () => {
      expect(getBackendCategoryForSlug('festival')).toBe('FESTIVAL');
      expect(getBackendCategoryForSlug('festas')).toBe('FESTA');
      expect(getBackendCategoryForSlug('futevolei')).toBe('FUTEBOL');
      expect(getBackendCategoryForSlug('beach-soccer')).toBe('FUTEBOL');
      expect(getBackendCategoryForSlug('flag-football')).toBe('FUTEBOL');
      expect(getBackendCategoryForSlug('orientacao')).toBe('CORRIDA');
    });

    it('contém slugs esperados na amostra', () => {
      const values = SAMPLE.map((c) => c.value);
      expect(values).toContain('casamento-civil');
      expect(values).toContain('carnaval');
      expect(values).toContain('concerto');
      expect(values).toContain('congresso');
    });
  });

  describe('getCategoryLabel', () => {
    beforeEach(() => {
      resetAlbumCategoryOptionsCache();
      setAlbumCategoryOptionsCacheForTests(SAMPLE);
    });

    it('retorna o label quando o slug está no cache', () => {
      expect(getCategoryLabel('casamento-civil')).toBe('Casamento Civil');
      expect(getCategoryLabel('carnaval')).toBe('Carnaval');
      expect(getCategoryLabel('concerto')).toBe('Concerto');
      expect(getCategoryLabel('congresso')).toBe('Congresso');
    });

    it('retorna o próprio valor para slug desconhecido (sem cache)', () => {
      resetAlbumCategoryOptionsCache();
      expect(getCategoryLabel('unknown-category')).toBe('unknown-category');
      expect(getCategoryLabel('random')).toBe('random');
    });

    it('usa rótulos agregados quando o cache está vazio e o slug é o do mapApiAlbumToAlbum', () => {
      resetAlbumCategoryOptionsCache();
      expect(getCategoryLabel('festas')).toBe('Festas');
      expect(getCategoryLabel('corrida')).toBe('Corrida');
    });

    it('retorna string vazia para entrada vazia', () => {
      expect(getCategoryLabel('')).toBe('');
    });

    it('lida com undefined e null', () => {
      expect(getCategoryLabel(undefined as any)).toBe('');
      expect(getCategoryLabel(null as any)).toBe('');
    });

    it('retorna "Todos" para "all"', () => {
      expect(getCategoryLabel('all')).toBe('Todos');
    });
  });

  describe('fetchAlbumCategoryOptions', () => {
    const origFetch = global.fetch;

    beforeEach(() => {
      resetAlbumCategoryOptionsCache();
    });

    afterEach(() => {
      global.fetch = origFetch;
    });

    it('preenche o cache a partir da resposta JSON', async () => {
      const payload = SAMPLE;
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(payload),
      } as Response);

      const out = await fetchAlbumCategoryOptions();
      expect(out).toEqual(payload);
      expect(getBackendCategoryForSlug('orientacao')).toBe('CORRIDA');
    });
  });
});
