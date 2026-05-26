import type { Album } from '@/lib/types';

export const ALL_CITIES_VALUE = '__all__';
export const ALL_DATES_VALUE = '__all__';

export function albumMatchesSearch(album: Album, searchQuery: string): boolean {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    album.name.toLowerCase().includes(q) || album.location.toLowerCase().includes(q)
  );
}

export function albumMatchesCategories(
  album: Album,
  selectedCategories: string[]
): boolean {
  if (selectedCategories.length === 0) return true;
  return selectedCategories.some(
    (sel) => sel === album.category || sel === album.categoryGroup
  );
}

export function albumMatchesCity(album: Album, selectedCity: string): boolean {
  if (!selectedCity || selectedCity === ALL_CITIES_VALUE) return true;
  return album.location === selectedCity;
}

export function albumMonthKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function albumMatchesDateMonth(album: Album, selectedDateMonth: string): boolean {
  if (!selectedDateMonth || selectedDateMonth === ALL_DATES_VALUE) return true;
  return albumMonthKey(album.date) === selectedDateMonth;
}

export function hasActiveAlbumFilters(options: {
  searchQuery: string;
  selectedCategories: string[];
  selectedCity: string;
  selectedDateMonth: string;
}): boolean {
  return (
    options.searchQuery.trim().length > 0 ||
    options.selectedCategories.length > 0 ||
    options.selectedCity !== ALL_CITIES_VALUE ||
    options.selectedDateMonth !== ALL_DATES_VALUE
  );
}

export function filterAlbums(
  albums: Album[],
  options: {
    searchQuery: string;
    selectedCategories: string[];
    selectedCity: string;
    selectedDateMonth: string;
  }
): Album[] {
  return albums.filter((album) => {
    if (!albumMatchesSearch(album, options.searchQuery)) return false;
    if (!albumMatchesCategories(album, options.selectedCategories)) return false;
    if (!albumMatchesCity(album, options.selectedCity)) return false;
    if (!albumMatchesDateMonth(album, options.selectedDateMonth)) return false;
    return true;
  });
}

export function uniqueAlbumCities(albums: Album[]): string[] {
  const cities = new Set(
    albums.map((a) => a.location?.trim()).filter((loc): loc is string => Boolean(loc))
  );
  return Array.from(cities).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export function uniqueAlbumDateMonths(albums: Album[]): string[] {
  const months = new Set(
    albums.map((a) => albumMonthKey(a.date)).filter((key) => key.length > 0)
  );
  return Array.from(months).sort((a, b) => b.localeCompare(a));
}

export function formatAlbumDateMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(date);
}

export function formatAlbumResultsHeading(
  count: number,
  context: { searchQuery?: string; categoryLabel?: string; cityLabel?: string; dateLabel?: string }
): string {
  const formattedCount = count.toLocaleString('pt-BR');
  const albumWord = count === 1 ? 'álbum' : 'álbuns';
  let heading = `Exibindo ${formattedCount} ${albumWord}`;
  const term =
    context.searchQuery?.trim() ||
    context.categoryLabel?.trim() ||
    context.cityLabel?.trim() ||
    context.dateLabel?.trim();
  if (term) {
    heading += ` de '${term}'`;
  }
  return heading;
}
