'use client';

import { useState, useEffect } from 'react';
import { toast } from '@/lib/utils/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';
import { createAlbum, updateAlbum } from '@/lib/api';
import { createEventAlbum } from '@/lib/api/events';
import type { Album } from '@/lib/types';
import {
  fetchAlbumCategoryOptions,
  type AlbumCategoryOption,
} from '@/lib/album-categories';

interface AlbumFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingAlbum?: Album | null;
  /** Se definido, cria uma pasta dentro deste álbum (ex.: data da sessão). */
  parentForSubalbum?: { id: string; name: string } | null;
  /** Cria álbum raiz dentro de um evento (POST /api/events/:id/albums). */
  eventContext?: { eventId: string; eventName?: string } | null;
  onSuccess?: (album?: Album) => void;
}

export function AlbumFormDialog({
  open,
  onOpenChange,
  editingAlbum,
  parentForSubalbum,
  eventContext,
  onSuccess,
}: AlbumFormDialogProps) {
  const [albumName, setAlbumName] = useState('');
  const [albumDate, setAlbumDate] = useState('');
  const [albumTime, setAlbumTime] = useState('');
  const [albumLocation, setAlbumLocation] = useState('');
  const [albumCategory, setAlbumCategory] = useState<string>('');
  const [albumPricePerPhoto, setAlbumPricePerPhoto] = useState('');
  const [albumAllowFreeDownload, setAlbumAllowFreeDownload] = useState(false);
  const [albumAllowProgressiveDiscount, setAlbumAllowProgressiveDiscount] = useState(false);
  /** Apenas álbum raiz: permite criar pastas por data ou sessão. */
  const [albumAllowsSubalbums, setAlbumAllowsSubalbums] = useState(false);
  /** Apenas álbum raiz: aparece na home (/) e no perfil público. Novos álbuns começam desligado. */
  const [albumVisibleInPublicList, setAlbumVisibleInPublicList] = useState(false);
  const [albumAcceptsEnrollments, setAlbumAcceptsEnrollments] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<AlbumCategoryOption[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setCategoriesLoading(true);
    fetchAlbumCategoryOptions()
      .then((opts) => {
        if (!cancelled) setCategoryOptions(opts);
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) {
          setError('Não foi possível carregar as categorias. Tente fechar e abrir de novo.');
        }
      })
      .finally(() => {
        if (!cancelled) setCategoriesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || editingAlbum || !categoryOptions.length) return;
    setAlbumCategory((prev) => (prev.trim() ? prev : categoryOptions[0].value));
  }, [open, editingAlbum, categoryOptions]);

  // Reset form when dialog opens/closes or editingAlbum changes
  useEffect(() => {
    if (open) {
      if (editingAlbum) {
        // Preencher formulário com dados do álbum sendo editado
        setAlbumName(editingAlbum.name);
        const date = new Date(editingAlbum.date);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        setAlbumDate(`${year}-${month}-${day}`);
        setAlbumTime(`${hours}:${minutes}`);
        setAlbumLocation(editingAlbum.location || '');
        // A categoria já vem convertida do mapApiAlbumToAlbum, mas garantimos que seja um slug válido
        setAlbumCategory(editingAlbum.category || '');
        setAlbumPricePerPhoto(
          typeof editingAlbum.pricePerPhoto === "number" && Number.isFinite(editingAlbum.pricePerPhoto)
            ? String(editingAlbum.pricePerPhoto)
            : "",
        )
        setAlbumAllowFreeDownload(editingAlbum.allowFreeDownload ?? false);
        setAlbumAllowProgressiveDiscount(editingAlbum.allowProgressiveDiscount ?? false);
        setAlbumAllowsSubalbums(editingAlbum.allowsSubalbums ?? false);
        setAlbumVisibleInPublicList(editingAlbum.visibleInPublicList ?? false);
        setAlbumAcceptsEnrollments(editingAlbum.acceptsEnrollments ?? false);
      } else {
        // Reset form for new album
        setAlbumName('');
        setAlbumDate('');
        setAlbumTime('');
        setAlbumLocation('');
        setAlbumCategory('');
        setAlbumPricePerPhoto('');
        setAlbumAllowFreeDownload(false);
        setAlbumAllowProgressiveDiscount(false);
        setAlbumAllowsSubalbums(false);
        setAlbumVisibleInPublicList(false);
        setAlbumAcceptsEnrollments(false);
      }
      setError(null);
    }
  }, [open, editingAlbum, parentForSubalbum]);

  useEffect(() => {
    if (!open) return;
    if (albumAllowFreeDownload) {
      setAlbumPricePerPhoto("");
    } else {
      setAlbumPricePerPhoto((prev) => {
        const n = parseFloat(prev.replace(",", "."));
        if (!prev.trim() || !Number.isFinite(n) || n < 1) return "1";
        return prev;
      });
    }
  }, [albumAllowFreeDownload, open]);

  const isFolder = Boolean(parentForSubalbum || editingAlbum?.parentAlbumId);
  const isRootAlbum = !isFolder;
  const isEventScope = Boolean(eventContext || editingAlbum?.eventId);
  const showPublicList = isRootAlbum;
  const showEnrollments = isRootAlbum && !isEventScope;
  const showSubalbumsToggle = isRootAlbum && !isEventScope;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    // Validar campos obrigatórios
    if (!albumName.trim()) {
      setError('O nome do álbum é obrigatório');
      setIsSubmitting(false);
      return;
    }

    if (!albumDate) {
      setError('A data do álbum é obrigatória');
      setIsSubmitting(false);
      return;
    }

    if (!albumTime) {
      setError('A hora do álbum é obrigatória');
      setIsSubmitting(false);
      return;
    }

    if (!isFolder && !albumCategory.trim()) {
      setError('Selecione uma categoria');
      setIsSubmitting(false);
      return;
    }

    // Combinar data e hora e converter para ISO
    const dateValue = new Date(`${albumDate}T${albumTime}`);
    if (isNaN(dateValue.getTime())) {
      setError('Data e hora inválidas');
      setIsSubmitting(false);
      return;
    }

    let pricePerPhotoPayload: number | undefined;
    if (!isFolder) {
      if (albumAllowFreeDownload) {
        pricePerPhotoPayload = 0;
      } else {
        const raw = albumPricePerPhoto.trim().replace(",", ".");
        const p = raw ? parseFloat(raw) : NaN;
        if (!Number.isFinite(p) || p < 1) {
          setError("Informe o preço por foto: mínimo R$ 1,00.");
          setIsSubmitting(false);
          return;
        }
        pricePerPhotoPayload = p;
      }
    }

    try {
      const folderPayload = {
        name: albumName,
        date: dateValue.toISOString(),
        location: albumLocation || undefined,
      };

      const basePayload = isFolder
        ? folderPayload
        : {
            ...folderPayload,
            category_slug: albumCategory,
            price_per_photo: pricePerPhotoPayload,
            allow_free_download: albumAllowFreeDownload,
            allow_progressive_discount: albumAllowProgressiveDiscount,
          };

      const visibilityPayload = showPublicList
        ? {
            visible_in_public_list: albumVisibleInPublicList,
            ...(showEnrollments ? { accepts_enrollments: albumAcceptsEnrollments } : {}),
          }
        : {};

      let album: Album | undefined;
      if (editingAlbum) {
        const updatePayload = isFolder
          ? folderPayload
          : {
              ...basePayload,
              ...visibilityPayload,
              ...(showSubalbumsToggle ? { allows_subalbums: albumAllowsSubalbums } : {}),
            };
        album = await updateAlbum(editingAlbum.id, updatePayload);
      } else if (parentForSubalbum) {
        album = await createAlbum({
          ...basePayload,
          parent_album_id: parentForSubalbum.id,
          allows_subalbums: false,
          status: 'PUBLISHED',
        });
      } else if (eventContext) {
        await createEventAlbum(eventContext.eventId, {
          ...basePayload,
          visible_in_public_list: albumVisibleInPublicList,
          allows_subalbums: true,
          status: 'DRAFT',
        });
      } else {
        album = await createAlbum({
          ...basePayload,
          ...visibilityPayload,
          allows_subalbums: albumAllowsSubalbums,
          status: 'PUBLISHED',
        });
      }

      toast.success(editingAlbum ? 'Álbum atualizado com sucesso!' : 'Álbum criado com sucesso!', {
        description: editingAlbum
          ? `As alterações em ${editingAlbum.name} foram salvas.`
          : album
            ? `${album.name} foi adicionado à sua lista de álbuns.`
            : 'Álbum adicionado ao evento.',
      });

      onSuccess?.(album);
      onOpenChange(false);
    } catch (err) {
      let errorMessage = 'Erro ao salvar álbum';
      if (err instanceof Error) {
        errorMessage = err.message;
      } else if (typeof err === 'string') {
        errorMessage = err;
      } else if (err && typeof err === 'object') {
        // Tentar extrair mensagem de erro de objetos
        const errorObj = err as any;
        errorMessage = errorObj.message || errorObj.detail || errorObj.error || JSON.stringify(err);
      }
      setError(errorMessage);
      toast.error('Erro ao salvar álbum', {
        description: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
        <DialogHeader>
          <DialogTitle>
            {editingAlbum
              ? isFolder
                ? 'Editar pasta'
                : 'Editar álbum'
              : parentForSubalbum
                ? `Nova pasta em “${parentForSubalbum.name}”`
                : eventContext
                  ? `Novo álbum em ${eventContext.eventName ?? 'evento'}`
                  : 'Criar novo álbum'}
          </DialogTitle>
          <DialogDescription>
            {editingAlbum
              ? isFolder
                ? 'Nome, data e local da pasta onde as fotos são enviadas.'
                : 'Atualize as informações do álbum, incluindo vitrine pública.'
              : parentForSubalbum
                ? 'Use o nome e a data da sessão (ex.: 16/04/2026). As fotos ficam nesta pasta.'
                : eventContext
                  ? 'Preço e categoria valem para este álbum. Depois crie pastas (dia 1, dia 2…).'
                  : 'Preencha os dados do novo álbum'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
          )}

          <div className="space-y-2">
            <Label htmlFor="albumName">Nome do álbum *</Label>
            <Input
              id="albumName"
              value={albumName}
              onChange={(e) => setAlbumName(e.target.value)}
              placeholder="Ex: Casamento João e Maria"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="albumDate">Data do álbum *</Label>
              <input
                id="albumDate"
                type="date"
                value={albumDate}
                onChange={(e) => setAlbumDate(e.target.value)}
                required
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="albumTime">Hora do álbum *</Label>
              <input
                id="albumTime"
                type="time"
                value={albumTime}
                onChange={(e) => setAlbumTime(e.target.value)}
                required
                step="60"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm [&::-webkit-calendar-picker-indicator]:cursor-pointer"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="albumLocation">Localização</Label>
            <Input
              id="albumLocation"
              value={albumLocation}
              onChange={(e) => setAlbumLocation(e.target.value)}
              placeholder="Ex: São Paulo, SP"
            />
          </div>

              {!isFolder && (
                <div className="space-y-2">
                  <Label htmlFor="albumCategorySelect">Categoria</Label>
                  <select
                    id="albumCategorySelect"
                    value={albumCategory}
                    onChange={(e) => setAlbumCategory(e.target.value)}
                    disabled={categoriesLoading || categoryOptions.length === 0}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
                  >
                    {categoriesLoading && categoryOptions.length === 0 ? (
                      <option value={albumCategory}>Carregando categorias…</option>
                    ) : (
                      categoryOptions.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

          {!isFolder && (
          <div
            className="overflow-hidden rounded-lg border border-border bg-muted/20"
            role="group"
            aria-label="Opções do álbum"
          >
            <div className="divide-y divide-border">
              <div className="flex min-h-13 items-center justify-between gap-3 px-3 py-3 sm:min-h-14 sm:px-4 sm:py-3.5">
                <Label
                  htmlFor="album-switch-free-download"
                  className="min-w-0 flex-1 cursor-pointer text-sm leading-snug text-muted-foreground"
                >
                  Download gratuito — Permitir download gratuito das fotos
                </Label>
                <Switch
                  id="album-switch-free-download"
                  checked={albumAllowFreeDownload}
                  onCheckedChange={setAlbumAllowFreeDownload}
                  className="shrink-0"
                />
              </div>
              {albumAllowFreeDownload ? (
                <div className="px-3 py-3 sm:px-4 sm:py-3.5">
                  <p className="text-sm text-muted-foreground">
                    Com download gratuito as fotos ficam sem cobrança — não precisa informar preço.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 px-3 py-3 sm:px-4 sm:py-3.5">
                  <Label htmlFor="albumPricePerPhoto">Preço por foto (R$)</Label>
                  <Input
                    id="albumPricePerPhoto"
                    type="number"
                    step="0.01"
                    min={1}
                    value={albumPricePerPhoto}
                    onChange={(e) => setAlbumPricePerPhoto(e.target.value)}
                    placeholder="1.00"
                  />
                  <p className="text-xs text-muted-foreground">Mínimo R$ 1,00 por foto.</p>
                </div>
              )}
              <div className="flex min-h-13 items-center justify-between gap-3 px-3 py-3 sm:min-h-14 sm:px-4 sm:py-3.5">
                <Label
                  htmlFor="album-switch-progressive-discount"
                  className="min-w-0 flex-1 cursor-pointer text-sm leading-snug text-muted-foreground"
                >
                  Desconto progressivo — ≥2 fotos 5%, ≥5 10%, ≥10 20%
                </Label>
                <Switch
                  id="album-switch-progressive-discount"
                  checked={albumAllowProgressiveDiscount}
                  onCheckedChange={setAlbumAllowProgressiveDiscount}
                  className="shrink-0"
                />
              </div>
              {showPublicList ? (
                <div className="flex min-h-13 items-center justify-between gap-3 px-3 py-3 sm:min-h-14 sm:px-4 sm:py-3.5">
                  <div className="min-w-0 flex-1 space-y-1 pr-1">
                    <Label
                      htmlFor="album-switch-visible-public"
                      className="cursor-pointer text-sm font-medium leading-snug"
                    >
                      Exibir na lista pública
                    </Label>
                    <p className="text-xs leading-snug text-muted-foreground">
                      Quando desligado, o álbum não aparece na página &quot;Álbuns&quot; nem na vitrine do seu
                      perfil. Você ainda pode abrir e compartilhar o link direto.
                    </p>
                  </div>
                  <Switch
                    id="album-switch-visible-public"
                    checked={albumVisibleInPublicList}
                    onCheckedChange={setAlbumVisibleInPublicList}
                    className="shrink-0"
                  />
                </div>
              ) : null}
              {showEnrollments ? (
                <div className="flex min-h-13 items-center justify-between gap-3 px-3 py-3 sm:min-h-14 sm:px-4 sm:py-3.5">
                  <div className="min-w-0 flex-1 space-y-1 pr-1">
                    <Label
                      htmlFor="album-switch-enrollments"
                      className="cursor-pointer text-sm font-medium leading-snug"
                    >
                      Aceitar inscrições de fotógrafos
                    </Label>
                    <p className="text-xs leading-snug text-muted-foreground">
                      Evento aparece em &quot;Eventos disponíveis&quot;. Fotógrafos pedem participação e você
                      autoriza antes do envio de fotos.
                    </p>
                  </div>
                  <Switch
                    id="album-switch-enrollments"
                    checked={albumAcceptsEnrollments}
                    onCheckedChange={setAlbumAcceptsEnrollments}
                    className="shrink-0"
                  />
                </div>
              ) : null}
              {showSubalbumsToggle ? (
                <div className="flex min-h-13 items-center justify-between gap-3 px-3 py-3 sm:min-h-14 sm:px-4 sm:py-3.5">
                  <div className="min-w-0 flex-1 space-y-1 pr-1">
                    <Label
                      htmlFor="album-switch-subalbums"
                      className="cursor-pointer text-sm font-medium leading-snug"
                    >
                      Pastas por data ou sessão
                    </Label>
                    <p className="text-xs leading-snug text-muted-foreground">
                      Marque se este álbum terá pastas internas (ex.: &quot;Treino Semanal&quot; com datas
                      16/04/2026, 28/04/2026). Depois use &quot;Nova pasta&quot; na lista.
                    </p>
                  </div>
                  <Switch
                    id="album-switch-subalbums"
                    checked={albumAllowsSubalbums}
                    onCheckedChange={setAlbumAllowsSubalbums}
                    className="shrink-0"
                  />
                </div>
              ) : null}
            </div>
          </div>
          ) : null}

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || (!isFolder && (categoriesLoading || categoryOptions.length === 0))}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {editingAlbum ? 'Salvando...' : 'Criando...'}
                </>
              ) : editingAlbum ? (
                'Salvar alterações'
              ) : parentForSubalbum ? (
                'Criar pasta'
              ) : (
                'Criar álbum'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
