import type { Event } from '@/lib/api/events';
import {
  ALL_CITIES_VALUE,
  ALL_DATES_VALUE,
  albumMonthKey,
  formatAlbumDateMonthLabel,
} from '@/lib/album-list-filters';

export { ALL_CITIES_VALUE, ALL_DATES_VALUE };
export { formatAlbumDateMonthLabel as formatEventDateMonthLabel };

export function eventMatchesSearch(event: Event, searchQuery: string): boolean {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;
  const fields = [
    event.name,
    event.location,
    event.organizerName,
    event.organizerSlug,
    event.description,
  ];
  return fields.some((field) => field.toLowerCase().includes(q));
}

export function eventMatchesCategory(event: Event, selectedCategory: string): boolean {
  if (!selectedCategory || selectedCategory === ALL_CATEGORIES_VALUE) return true;
  return event.categorySlug === selectedCategory || event.category === selectedCategory;
}

export function eventMatchesLocation(event: Event, selectedLocation: string): boolean {
  if (!selectedLocation || selectedLocation === ALL_CITIES_VALUE) return true;
  return event.location === selectedLocation;
}

export function eventMatchesDateMonth(event: Event, selectedDateMonth: string): boolean {
  if (!selectedDateMonth || selectedDateMonth === ALL_DATES_VALUE) return true;
  return albumMonthKey(event.startDate) === selectedDateMonth;
}

export const ALL_CATEGORIES_VALUE = '__all__';

export function hasActiveEventFilters(options: {
  searchQuery: string;
  selectedCategory: string;
  selectedLocation: string;
  selectedDateMonth: string;
}): boolean {
  return (
    options.searchQuery.trim().length > 0 ||
    options.selectedCategory !== ALL_CATEGORIES_VALUE ||
    options.selectedLocation !== ALL_CITIES_VALUE ||
    options.selectedDateMonth !== ALL_DATES_VALUE
  );
}

export function filterEvents(
  events: Event[],
  options: {
    searchQuery: string;
    selectedCategory: string;
    selectedLocation: string;
    selectedDateMonth: string;
  }
): Event[] {
  return events.filter((event) => {
    if (!eventMatchesSearch(event, options.searchQuery)) return false;
    if (!eventMatchesCategory(event, options.selectedCategory)) return false;
    if (!eventMatchesLocation(event, options.selectedLocation)) return false;
    if (!eventMatchesDateMonth(event, options.selectedDateMonth)) return false;
    return true;
  });
}

export function uniqueEventLocations(events: Event[]): string[] {
  const locations = new Set(
    events.map((e) => e.location?.trim()).filter((loc): loc is string => Boolean(loc))
  );
  return Array.from(locations).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function uniqueEventDateMonths(events: Event[]): string[] {
  const months = new Set(
    events.map((e) => albumMonthKey(e.startDate)).filter((key) => key.length > 0)
  );
  return Array.from(months).sort((a, b) => b.localeCompare(a));
}

export function uniqueEventCategories(
  events: Event[]
): { value: string; label: string }[] {
  const seen = new Map<string, string>();
  for (const event of events) {
    const value = event.categorySlug || event.category;
    if (!value?.trim()) continue;
    if (!seen.has(value)) {
      seen.set(value, value);
    }
  }
  return Array.from(seen.keys())
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    .map((value) => ({ value, label: value }));
}

export function formatEventResultsHeading(
  count: number,
  context: {
    searchQuery?: string;
    categoryLabel?: string;
    locationLabel?: string;
    dateLabel?: string;
  }
): string {
  const formattedCount = count.toLocaleString('pt-BR');
  const eventWord = count === 1 ? 'evento' : 'eventos';
  let heading = `Exibindo ${formattedCount} ${eventWord}`;
  const term =
    context.searchQuery?.trim() ||
    context.categoryLabel?.trim() ||
    context.locationLabel?.trim() ||
    context.dateLabel?.trim();
  if (term) {
    heading += ` de '${term}'`;
  }
  return heading;
}
