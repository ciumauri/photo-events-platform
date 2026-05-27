import {
  albumMatchesCity,
  albumMatchesDateMonth,
  albumMonthKey,
  filterAlbums,
  formatAlbumResultsHeading,
  hasActiveAlbumFilters,
  ALL_CITIES_VALUE,
  ALL_DATES_VALUE,
} from '@/lib/album-list-filters';
import type { Album } from '@/lib/types';

const baseAlbum: Album = {
  id: '1',
  name: 'Teste',
  date: new Date('2024-03-15'),
  location: 'São Paulo, SP',
  category: 'festas',
  categoryGroup: 'festas',
  photographerId: 'p1',
  photographerName: 'Fotógrafo',
  photographerSlug: 'fotografo',
  coverImage: '',
  totalPhotos: 10,
  pricePerPhoto: 5,
};

describe('album-list-filters', () => {
  it('formats results heading with locale count and search term', () => {
    expect(formatAlbumResultsHeading(26133, { searchQuery: 'Crossfit' })).toBe(
      "Exibindo 26.133 álbuns de 'Crossfit'"
    );
    expect(formatAlbumResultsHeading(1, { categoryLabel: 'Festas' })).toBe(
      "Exibindo 1 álbum de 'Festas'"
    );
  });

  it('detects active filters', () => {
    expect(
      hasActiveAlbumFilters({
        searchQuery: '',
        selectedCategories: [],
        selectedCity: ALL_CITIES_VALUE,
        selectedDateMonth: ALL_DATES_VALUE,
      })
    ).toBe(false);

    expect(
      hasActiveAlbumFilters({
        searchQuery: '',
        selectedCategories: [],
        selectedCity: 'São Paulo, SP',
        selectedDateMonth: ALL_DATES_VALUE,
      })
    ).toBe(true);
  });

  it('filters by city and date immediately', () => {
    const albums = [baseAlbum];

    expect(
      filterAlbums(albums, {
        searchQuery: '',
        selectedCategories: [],
        selectedCity: 'Rio de Janeiro, RJ',
        selectedDateMonth: ALL_DATES_VALUE,
      })
    ).toHaveLength(0);

    expect(
      filterAlbums(albums, {
        searchQuery: '',
        selectedCategories: [],
        selectedCity: 'São Paulo, SP',
        selectedDateMonth: '2024-03',
      })
    ).toHaveLength(1);

    expect(albumMonthKey(baseAlbum.date)).toBe('2024-03');
    expect(albumMatchesDateMonth(baseAlbum, '2024-03')).toBe(true);
    expect(albumMatchesCity(baseAlbum, ALL_CITIES_VALUE)).toBe(true);
    expect(albumMatchesCity(baseAlbum, 'São Paulo, SP')).toBe(true);
  });
});
