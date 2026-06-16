import type { Event } from '@/lib/api/events';
import {
  ALL_CATEGORIES_VALUE,
  ALL_CITIES_VALUE,
  ALL_DATES_VALUE,
  filterEvents,
  formatEventResultsHeading,
  hasActiveEventFilters,
} from '@/lib/event-list-filters';

const baseEvent: Event = {
  id: '1',
  organizerId: 'org-1',
  organizerSlug: 'organizador',
  organizerName: 'Organizador Teste',
  name: 'Corrida de Verão',
  description: 'Evento esportivo em São Paulo',
  startDate: new Date('2024-06-15T08:00:00'),
  endDate: new Date('2024-06-15T18:00:00'),
  status: 'PUBLISHED',
  location: 'São Paulo, SP',
  coverImage: '',
  category: 'corrida',
  categorySlug: 'corrida',
  pricePerPhoto: 12.49,
  allowFreeDownload: false,
  allowProgressiveDiscount: false,
  acceptsEnrollments: true,
  visibleInPublicList: true,
  createdAt: new Date('2024-01-01'),
  albumCount: 3,
};

describe('event-list-filters', () => {
  it('formats results heading with locale count and search term', () => {
    expect(formatEventResultsHeading(42, { searchQuery: 'Corrida' })).toBe(
      "Exibindo 42 eventos de 'Corrida'"
    );
    expect(formatEventResultsHeading(1, { locationLabel: 'São Paulo, SP' })).toBe(
      "Exibindo 1 evento de 'São Paulo, SP'"
    );
  });

  it('detects active filters', () => {
    expect(
      hasActiveEventFilters({
        searchQuery: '',
        selectedCategory: ALL_CATEGORIES_VALUE,
        selectedLocation: ALL_CITIES_VALUE,
        selectedDateMonth: ALL_DATES_VALUE,
      })
    ).toBe(false);

    expect(
      hasActiveEventFilters({
        searchQuery: 'teste',
        selectedCategory: ALL_CATEGORIES_VALUE,
        selectedLocation: ALL_CITIES_VALUE,
        selectedDateMonth: ALL_DATES_VALUE,
      })
    ).toBe(true);
  });

  it('filters by search, category, location and date', () => {
    const events = [baseEvent];

    expect(
      filterEvents(events, {
        searchQuery: 'inexistente',
        selectedCategory: ALL_CATEGORIES_VALUE,
        selectedLocation: ALL_CITIES_VALUE,
        selectedDateMonth: ALL_DATES_VALUE,
      })
    ).toHaveLength(0);

    expect(
      filterEvents(events, {
        searchQuery: 'corrida',
        selectedCategory: ALL_CATEGORIES_VALUE,
        selectedLocation: ALL_CITIES_VALUE,
        selectedDateMonth: ALL_DATES_VALUE,
      })
    ).toHaveLength(1);

    expect(
      filterEvents(events, {
        searchQuery: '',
        selectedCategory: 'festas',
        selectedLocation: ALL_CITIES_VALUE,
        selectedDateMonth: ALL_DATES_VALUE,
      })
    ).toHaveLength(0);

    expect(
      filterEvents(events, {
        searchQuery: '',
        selectedCategory: ALL_CATEGORIES_VALUE,
        selectedLocation: 'São Paulo, SP',
        selectedDateMonth: '2024-06',
      })
    ).toHaveLength(1);
  });
});
