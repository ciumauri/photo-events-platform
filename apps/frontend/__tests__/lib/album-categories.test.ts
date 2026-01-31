import { ALBUM_CATEGORIES, getCategoryLabel } from '@/lib/album-categories';

describe('Album Categories', () => {
  describe('ALBUM_CATEGORIES', () => {
    it('contains many categories', () => {
      expect(ALBUM_CATEGORIES.length).toBeGreaterThan(50);
    });

    it('has proper structure for each category', () => {
      ALBUM_CATEGORIES.forEach((category) => {
        expect(category).toHaveProperty('value');
        expect(category).toHaveProperty('label');
        expect(typeof category.value).toBe('string');
        expect(typeof category.label).toBe('string');
      });
    });

    it('contains expected categories', () => {
      const values = ALBUM_CATEGORIES.map((cat) => cat.value);
      expect(values).toContain('casamento-civil');
      expect(values).toContain('carnaval');
      expect(values).toContain('concerto');
      expect(values).toContain('congresso');
    });

    it('has valid labels', () => {
      const labels = ALBUM_CATEGORIES.map((cat) => cat.label);
      expect(labels).toContain('Casamento Civil');
      expect(labels).toContain('Carnaval');
      expect(labels).toContain('Concerto');
      expect(labels).toContain('Congresso');
    });
  });

  describe('getCategoryLabel', () => {
    it('returns correct label for valid categories', () => {
      expect(getCategoryLabel('casamento-civil')).toBe('Casamento Civil');
      expect(getCategoryLabel('carnaval')).toBe('Carnaval');
      expect(getCategoryLabel('concerto')).toBe('Concerto');
      expect(getCategoryLabel('congresso')).toBe('Congresso');
    });

    it('returns the value itself for unknown categories', () => {
      expect(getCategoryLabel('unknown-category')).toBe('unknown-category');
      expect(getCategoryLabel('random')).toBe('random');
    });

    it('returns "Outros" for empty string', () => {
      expect(getCategoryLabel('')).toBe('Outros');
    });

    it('handles undefined input', () => {
      expect(getCategoryLabel(undefined as any)).toBe('Outros');
    });

    it('handles null input', () => {
      expect(getCategoryLabel(null as any)).toBe('Outros');
    });

    it('returns "Todos" for "all" category', () => {
      expect(getCategoryLabel('all')).toBe('Todos');
    });
  });
});
