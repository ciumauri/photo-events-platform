'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { PageHero } from '@/components/page-hero';
import { PageShell } from '@/components/page-shell';
import { PAGE_MAIN_CLASS } from '@/lib/page-layout';
import { AlbumCard } from '@/components/album-card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import { Search, SlidersHorizontal, Loader2 } from 'lucide-react';
import { fetchAlbums } from '@/lib/api';
import type { Album } from '@/lib/types';
import {
  MAIN_HOME_CATEGORIES,
  fetchAlbumCategoryOptions,
  type AlbumCategoryOption,
} from '@/lib/album-categories';
import {
  ALL_CITIES_VALUE,
  ALL_DATES_VALUE,
  filterAlbums,
  formatAlbumDateMonthLabel,
  formatAlbumResultsHeading,
  uniqueAlbumCities,
  uniqueAlbumDateMonths,
} from '@/lib/album-list-filters';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';

export default function AlbunsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState(ALL_CITIES_VALUE);
  const [selectedDateMonth, setSelectedDateMonth] = useState(ALL_DATES_VALUE);
  const [filtersPanelVisible, setFiltersPanelVisible] = useState(false);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [filterDialogOpen, setFilterDialogOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryOptions, setCategoryOptions] = useState<AlbumCategoryOption[]>([]);
  const [draftCategories, setDraftCategories] = useState<string[]>([]);
  const [draftCity, setDraftCity] = useState(ALL_CITIES_VALUE);
  const [draftDateMonth, setDraftDateMonth] = useState(ALL_DATES_VALUE);

  useEffect(() => {
    void fetchAlbumCategoryOptions()
      .then(setCategoryOptions)
      .catch((err) => console.error('Error loading album categories:', err));
  }, []);

  useEffect(() => {
    async function loadAlbums() {
      try {
        setIsLoading(true);
        setError(null);
        const data = await fetchAlbums();
        setAlbums(data);
      } catch (err) {
        console.error('Error loading albums:', err);
        setError('Erro ao carregar álbuns. Tente novamente mais tarde.');
      } finally {
        setIsLoading(false);
      }
    }

    loadAlbums();
  }, []);

  useEffect(() => {
    const shouldFocus = searchParams?.get('focus') === 'search';
    if (shouldFocus) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [searchParams]);

  const hasCategoryFilter = selectedCategories.length > 0;

  const filteredCategoryOptions = categoryOptions.filter((c) =>
    c.label.toLowerCase().includes(categorySearch.toLowerCase())
  );

  const cityOptions = useMemo(() => uniqueAlbumCities(albums), [albums]);
  const dateMonthOptions = useMemo(() => uniqueAlbumDateMonths(albums), [albums]);

  const filteredAlbums = useMemo(
    () =>
      filterAlbums(albums, {
        searchQuery,
        selectedCategories,
        selectedCity,
        selectedDateMonth,
        applyCityAndDate: filtersPanelVisible,
      }),
    [
      albums,
      searchQuery,
      selectedCategories,
      selectedCity,
      selectedDateMonth,
      filtersPanelVisible,
    ]
  );

  const resultsCategoryLabel = useMemo(() => {
    if (selectedCategories.length === 0) return undefined;
    if (selectedCategories.length === 1) {
      const chip = MAIN_HOME_CATEGORIES.find((c) => c.value === selectedCategories[0]);
      if (chip) return chip.label;
      const option = categoryOptions.find((c) => c.value === selectedCategories[0]);
      return option?.label;
    }
    return selectedCategories
      .map((value) => {
        const chip = MAIN_HOME_CATEGORIES.find((c) => c.value === value);
        if (chip) return chip.label;
        return categoryOptions.find((c) => c.value === value)?.label ?? value;
      })
      .join(', ');
  }, [selectedCategories, categoryOptions]);

  const resultsHeading = formatAlbumResultsHeading(filteredAlbums.length, {
    searchQuery: searchQuery.trim() ? searchQuery : undefined,
    categoryLabel: !searchQuery.trim() ? resultsCategoryLabel : undefined,
  });

  const handleChipClick = (value: string) => {
    if (value === 'all') {
      setSelectedCategories([]);
    } else {
      setSelectedCategories([value]);
    }
  };

  const toggleDraftCategory = (value: string) => {
    setDraftCategories((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  };

  const openFilterDialog = () => {
    setDraftCategories(selectedCategories);
    setDraftCity(selectedCity);
    setDraftDateMonth(selectedDateMonth);
    setCategorySearch('');
    setFilterDialogOpen(true);
  };

  const applyFilters = () => {
    setSelectedCategories(draftCategories);
    setSelectedCity(draftCity);
    setSelectedDateMonth(draftDateMonth);
    setFiltersPanelVisible(true);
    setFilterDialogOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategories([]);
    setSelectedCity(ALL_CITIES_VALUE);
    setSelectedDateMonth(ALL_DATES_VALUE);
    setDraftCategories([]);
    setDraftCity(ALL_CITIES_VALUE);
    setDraftDateMonth(ALL_DATES_VALUE);
    setFiltersPanelVisible(false);
  };

  const isChipActive = (value: string) => {
    if (value === 'all') return !hasCategoryFilter;
    return hasCategoryFilter && selectedCategories.length === 1 && selectedCategories[0] === value;
  };

  return (
    <PageShell>
      <PageHero
        title={
          <>
            Seus melhores momentos, salvos <span className="text-brand">para sempre</span>.
          </>
        }
        description="Busque pelo álbum, encontre suas melhores fotos e faça download instantâneo após o pagamento."
      >
        <div className="mx-auto max-w-2xl">
          <div className="flex gap-3">
            <div className="relative flex-1 group">
              <Search
                className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground/55 transition-colors group-focus-within:text-brand dark:text-foreground/65"
                aria-hidden
              />
              <Input
                ref={searchInputRef}
                placeholder="Buscar álbuns por nome ou local..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-12 w-full rounded-full border border-border bg-card pl-12 text-foreground shadow-sm transition-all placeholder:text-foreground/55 focus-visible:border-brand/40 focus-visible:ring-2 focus-visible:ring-brand dark:placeholder:text-foreground/60"
              />
            </div>
            <Dialog open={filterDialogOpen} onOpenChange={setFilterDialogOpen}>
              <Button
                variant="outline"
                size="icon"
                aria-label="Filtros"
                onClick={openFilterDialog}
                className="h-12 w-12 shrink-0 rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:border-brand/30 hover:bg-secondary hover:text-brand"
              >
                <SlidersHorizontal className="h-5 w-5" />
              </Button>

              <DialogContent className="w-[calc(100vw-2rem)] max-w-sm rounded-xl border-border bg-popover p-5 text-popover-foreground shadow-xl">
                <DialogTitle className="text-lg font-bold">Filtros</DialogTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Refine por cidade, data e categoria. Os resultados aparecem após aplicar.
                </p>

                <div className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Cidade
                    </label>
                    <Select value={draftCity} onValueChange={setDraftCity}>
                      <SelectTrigger className="w-full">
                        <span className="truncate text-left">
                          {draftCity === ALL_CITIES_VALUE ? 'Todas as cidades' : draftCity}
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_CITIES_VALUE}>Todas as cidades</SelectItem>
                        {cityOptions.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Data
                    </label>
                    <Select value={draftDateMonth} onValueChange={setDraftDateMonth}>
                      <SelectTrigger className="w-full">
                        <span className="truncate text-left">
                          {draftDateMonth === ALL_DATES_VALUE
                            ? 'Todas as datas'
                            : formatAlbumDateMonthLabel(draftDateMonth)}
                        </span>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_DATES_VALUE}>Todas as datas</SelectItem>
                        {dateMonthOptions.map((monthKey) => (
                          <SelectItem key={monthKey} value={monthKey}>
                            {formatAlbumDateMonthLabel(monthKey)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="mt-4">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Categoria
                  </label>
                  <Input
                    placeholder="Buscar categorias..."
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className="h-10 rounded-lg border-input text-sm focus-visible:ring-brand"
                  />
                </div>

                <ScrollArea className="mt-3 max-h-48 pr-2">
                  <div className="space-y-1">
                    {filteredCategoryOptions.map((c) => {
                      const checked = draftCategories.includes(c.value);
                      return (
                        <button
                          key={c.value}
                          type="button"
                          className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                          onClick={() => toggleDraftCategory(c.value)}
                        >
                          <span>{c.label}</span>
                          <Checkbox
                            checked={checked}
                            className="border-input data-[state=checked]:border-transparent data-[state=checked]:bg-brand"
                          />
                        </button>
                      );
                    })}
                  </div>
                </ScrollArea>

                <div className="mt-6 flex justify-between gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-lg border-border text-muted-foreground hover:bg-secondary"
                    onClick={() => {
                      setDraftCategories([]);
                      setDraftCity(ALL_CITIES_VALUE);
                      setDraftDateMonth(ALL_DATES_VALUE);
                    }}
                  >
                    Limpar
                  </Button>
                  <Button
                    size="sm"
                    className="rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover"
                    onClick={applyFilters}
                  >
                    Aplicar
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {MAIN_HOME_CATEGORIES.map((category) => {
              const active = isChipActive(category.value);
              return (
                <Badge
                  key={category.value}
                  variant={active ? 'default' : 'outline'}
                  className={`cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    active
                      ? 'scale-105 border-transparent bg-brand text-brand-foreground shadow-sm hover:bg-brand-hover'
                      : 'border-border bg-background/95 text-foreground/80 shadow-sm hover:border-brand/25 hover:bg-secondary hover:text-foreground'
                  }`}
                  onClick={() => handleChipClick(category.value)}
                >
                  {category.label}
                </Badge>
              );
            })}
          </div>
        </div>
      </PageHero>

      <main className={PAGE_MAIN_CLASS}>
        {filtersPanelVisible && (
          <div className="mb-6 border-b border-border pb-4">
            <h2 className="text-xl font-bold tracking-tight text-foreground">{resultsHeading}</h2>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Select value={selectedCity} onValueChange={setSelectedCity}>
                <SelectTrigger className="w-full sm:min-w-48 sm:w-auto">
                  <span className="truncate text-left">
                    {selectedCity === ALL_CITIES_VALUE ? 'Cidade' : selectedCity}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_CITIES_VALUE}>Todas as cidades</SelectItem>
                  {cityOptions.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedDateMonth} onValueChange={setSelectedDateMonth}>
                <SelectTrigger className="w-full sm:min-w-48 sm:w-auto">
                  <span className="truncate text-left">
                    {selectedDateMonth === ALL_DATES_VALUE
                      ? 'Data'
                      : formatAlbumDateMonthLabel(selectedDateMonth)}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_DATES_VALUE}>Todas as datas</SelectItem>
                  {dateMonthOptions.map((monthKey) => (
                    <SelectItem key={monthKey} value={monthKey}>
                      {formatAlbumDateMonthLabel(monthKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {isLoading ? (
          <div
            className="flex items-center justify-center py-24"
            role="status"
            aria-label="Carregando álbuns"
          >
            <Loader2 className="h-10 w-10 animate-spin text-brand" />
          </div>
        ) : error ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-xl border border-border bg-card p-8 py-20 text-center shadow-xs">
            <div className="rounded-full bg-brand/10 p-4 text-brand">
              <Search className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">Erro ao carregar álbuns</h3>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <Button
              variant="outline"
              className="mt-6 rounded-xl border-border text-foreground hover:bg-secondary"
              onClick={() => window.location.reload()}
            >
              Tentar novamente
            </Button>
          </div>
        ) : filteredAlbums.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-4 xl:gap-6">
            {filteredAlbums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        ) : (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-xl border border-border bg-card p-8 py-20 text-center shadow-xs">
            <div className="rounded-full bg-secondary p-4 text-muted-foreground">
              <Search className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">Nenhum álbum encontrado</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Tente ajustar os termos de pesquisa ou remover os filtros selecionados.
            </p>
            <Button
              variant="outline"
              className="mt-6 rounded-xl border-border bg-transparent text-foreground hover:bg-secondary"
              onClick={clearAllFilters}
            >
              Limpar filtros
            </Button>
          </div>
        )}
      </main>
    </PageShell>
  );
}
