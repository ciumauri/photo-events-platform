'use client';

import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/header';
import { AlbumCard } from '@/components/album-card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, SlidersHorizontal, Loader2 } from 'lucide-react';
import { fetchAlbums } from '@/lib/api';
import type { Album } from '@/lib/types';
import {
  MAIN_HOME_CATEGORIES,
  fetchAlbumCategoryOptions,
  type AlbumCategoryOption,
} from '@/lib/album-categories';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';

export default function AlbunsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [filterDialogOpen, setFilterDialogOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryOptions, setCategoryOptions] = useState<AlbumCategoryOption[]>([]);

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

  const filteredAlbums = albums.filter((album) => {
    const matchesSearch =
      album.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      album.location.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      !hasCategoryFilter ||
      selectedCategories.some((sel) => sel === album.category || sel === album.categoryGroup);
    return matchesSearch && matchesCategory;
  });

  const handleChipClick = (value: string) => {
    if (value === 'all') {
      setSelectedCategories([]);
    } else {
      setSelectedCategories([value]);
    }
  };

  const toggleCategoryFilter = (value: string) => {
    setSelectedCategories((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
    );
  };

  const isChipActive = (value: string) => {
    if (value === 'all') return !hasCategoryFilter;
    return hasCategoryFilter && selectedCategories.length === 1 && selectedCategories[0] === value;
  };

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground antialiased font-sans">
      <Header />

      {/* Hero Section com Imagem de Fundo Dinâmica */}
      <section className="border-b border-border bg-card/40 relative overflow-hidden min-h-[380px] flex items-center">
        {/* Detalhe linear superior com a cor viva da marca */}
        <div className="absolute top-0 left-0 w-full h-[4px] bg-brand z-10" />

        {/* Colagem de fotos em /public/background.png */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat pointer-events-none"
          style={{ backgroundImage: "url('/background.png')" }}
          aria-hidden
        />

        {/* Scrim para legibilidade do texto sobre a colagem */}
        <div className="absolute inset-0 bg-background/75 dark:bg-background/80 pointer-events-none" />
        <div className="absolute inset-0 bg-linear-to-b from-background/40 via-transparent to-background pointer-events-none" />

        <div className="mx-auto w-full max-w-400 px-4 py-16 sm:px-6 sm:py-20 lg:px-8 xl:px-10 relative z-10">
          <div className="mx-auto max-w-3xl text-center">
            <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl text-primary">
              Encontre suas fotos de <span className="text-brand">álbuns</span>
            </h1>
            <p className="mt-6 text-pretty text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto font-normal">
              Busque pelo álbum, encontre suas melhores fotos e faça download instantâneo após o
              pagamento.
            </p>
          </div>

          {/* Área do Input de Busca Centralizado */}
          <div className="mx-auto mt-10 max-w-2xl">
            <div className="flex gap-3">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-brand" />
                <Input
                  ref={searchInputRef}
                  placeholder="Buscar álbuns por nome ou local..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-12 w-full bg-secondary/90 text-secondary-foreground placeholder:text-muted-foreground border-transparent rounded-full focus-visible:ring-2 focus-visible:ring-brand focus-visible:bg-background transition-all backdrop-blur-xs"
                />
              </div>
              <Dialog open={filterDialogOpen} onOpenChange={setFilterDialogOpen}>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Filtros"
                  onClick={() => setFilterDialogOpen(true)}
                  className="h-12 w-12 rounded-full border-border bg-background/80 hover:bg-secondary text-foreground hover:text-brand transition-colors backdrop-blur-xs shadow-xs"
                >
                  <SlidersHorizontal className="h-5 w-5" />
                </Button>

                <DialogContent className="max-w-sm w-[calc(100vw-2rem)] border-border bg-popover text-popover-foreground p-5 rounded-xl shadow-xl">
                  <DialogTitle className="text-lg font-bold">Filtrar por categoria</DialogTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Selecione uma ou mais categorias para filtrar os álbuns.
                  </p>

                  <div className="mt-4">
                    <Input
                      placeholder="Buscar categorias..."
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      className="h-10 text-sm border-input rounded-lg focus-visible:ring-brand"
                    />
                  </div>

                  <ScrollArea className="mt-4 max-h-60 pr-2">
                    <div className="space-y-1">
                      {filteredCategoryOptions.map((c) => {
                        const checked = selectedCategories.includes(c.value);
                        return (
                          <button
                            key={c.value}
                            type="button"
                            className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-sm text-left font-medium hover:bg-secondary transition-colors text-foreground"
                            onClick={() => toggleCategoryFilter(c.value)}
                          >
                            <span>{c.label}</span>
                            <Checkbox
                              checked={checked}
                              className="border-input data-[state=checked]:bg-brand data-[state=checked]:border-transparent"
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
                      className="rounded-lg text-muted-foreground hover:bg-secondary border-border"
                      onClick={() => setSelectedCategories([])}
                    >
                      Limpar
                    </Button>
                    <Button
                      size="sm"
                      className="rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover"
                      onClick={() => setFilterDialogOpen(false)}
                    >
                      Aplicar
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* Chips de Categoria Hidratados com a Cor Brand Correta */}
            <div className="mt-6 flex flex-col gap-3">
              <div className="flex flex-wrap justify-center gap-2">
                {MAIN_HOME_CATEGORIES.map((category) => {
                  const active = isChipActive(category.value);
                  return (
                    <Badge
                      key={category.value}
                      variant={active ? 'default' : 'outline'}
                      className={`cursor-pointer px-4 py-1.5 text-xs font-semibold rounded-full border transition-all duration-200 ${
                        active
                          ? 'bg-brand text-brand-foreground border-transparent shadow-xs scale-105'
                          : 'bg-background text-muted-foreground border-border hover:bg-secondary hover:text-foreground'
                      }`}
                      onClick={() => handleChipClick(category.value)}
                    >
                      {category.label}
                    </Badge>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Grid Principal de Conteúdo */}
      <main className="mx-auto w-full max-w-400 px-4 py-8 sm:px-6 lg:px-8 xl:px-10 flex-1">
        <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {isLoading ? (
              'Carregando álbuns...'
            ) : error ? (
              'Erro ao carregar álbuns'
            ) : (
              <span>
                {filteredAlbums.length}{' '}
                {filteredAlbums.length !== 1 ? 'álbuns encontrados' : 'álbum encontrado'}
              </span>
            )}
          </h2>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-10 w-10 animate-spin text-brand" />
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center bg-card rounded-xl border border-border p-8 max-w-md mx-auto shadow-xs">
            <div className="rounded-full bg-brand/10 p-4 text-brand">
              <Search className="h-8 w-8" />
            </div>
            <h3 className="mt-4 font-bold text-lg text-foreground">Erro ao carregar álbuns</h3>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <Button
              variant="outline"
              className="mt-6 border-border rounded-xl hover:bg-secondary text-foreground"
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
          <div className="flex flex-col items-center justify-center py-20 text-center bg-card rounded-xl border border-border p-8 max-w-md mx-auto shadow-xs">
            <div className="rounded-full bg-secondary p-4 text-muted-foreground">
              <Search className="h-8 w-8" />
            </div>
            <h3 className="mt-4 font-bold text-lg text-foreground">Nenhum álbum encontrado</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Tente ajustar os termos de pesquisa ou remover os filtros selecionados.
            </p>
            <Button
              variant="outline"
              className="mt-6 border-border rounded-xl hover:bg-secondary text-foreground bg-transparent"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategories([]);
              }}
            >
              Limpar filtros
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
