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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2 } from 'lucide-react';
import { createAlbum, updateAlbum } from '@/lib/api';
import type { Album } from '@/lib/types';
import { ALBUM_CATEGORIES } from '@/lib/album-categories';

/**
 * Converte categoria do backend para slug do frontend (deve bater com lib/api/albums.ts)
 */
function backendCategoryToSlug(backendCategory?: string | null): string {
  if (!backendCategory) return 'outros';
  const u = backendCategory.toUpperCase();
  const categoryMap: Record<string, string> = {
    CASAMENTO: 'casamento',
    FORMATURA: 'formatura',
    FESTA: 'festas',
    FESTIVAL: 'festival',
    CORPORATIVO: 'corporativo',
    FUTEBOL: 'futebol',
    CORRIDA: 'corrida',
    CROSSFIT: 'crossfit',
    ACADEMIA: 'academia',
    OUTRO: 'outros',
  };
  return categoryMap[u] ?? 'outros';
}

interface AlbumFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingAlbum?: Album | null;
  onSuccess?: (album: Album) => void;
}

export function AlbumFormDialog({
  open,
  onOpenChange,
  editingAlbum,
  onSuccess,
}: AlbumFormDialogProps) {
  const [albumName, setAlbumName] = useState('');
  const [albumDate, setAlbumDate] = useState('');
  const [albumTime, setAlbumTime] = useState('');
  const [albumLocation, setAlbumLocation] = useState('');
  const [albumCoverImage, setAlbumCoverImage] = useState('');
  const [albumCategory, setAlbumCategory] = useState<string>('outros');
  const [albumPricePerPhoto, setAlbumPricePerPhoto] = useState('');
  const [albumAllowFreeDownload, setAlbumAllowFreeDownload] = useState(false);
  const [albumAllowProgressiveDiscount, setAlbumAllowProgressiveDiscount] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        setAlbumCoverImage(editingAlbum.coverImage || '');
        // A categoria já vem convertida do mapApiAlbumToAlbum, mas garantimos que seja um slug válido
        setAlbumCategory(editingAlbum.category || 'outros');
        setAlbumPricePerPhoto(editingAlbum.pricePerPhoto.toString());
        setAlbumAllowFreeDownload(editingAlbum.allowFreeDownload ?? false);
        setAlbumAllowProgressiveDiscount(editingAlbum.allowProgressiveDiscount ?? false);
      } else {
        // Reset form for new album
        setAlbumName('');
        setAlbumDate('');
        setAlbumTime('');
        setAlbumLocation('');
        setAlbumCoverImage('');
        setAlbumCategory('outros');
        setAlbumPricePerPhoto('');
        setAlbumAllowFreeDownload(false);
        setAlbumAllowProgressiveDiscount(false);
      }
      setError(null);
    }
  }, [open, editingAlbum]);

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

    // Combinar data e hora e converter para ISO
    const dateValue = new Date(`${albumDate}T${albumTime}`);
    if (isNaN(dateValue.getTime())) {
      setError('Data e hora inválidas');
      setIsSubmitting(false);
      return;
    }

    try {
      const albumData = {
        name: albumName,
        date: dateValue.toISOString(),
        location: albumLocation || undefined,
        cover_image: albumCoverImage || undefined,
        category: albumCategory,
        price_per_photo: albumPricePerPhoto ? parseFloat(albumPricePerPhoto) : undefined,
        allow_free_download: albumAllowFreeDownload,
        allow_progressive_discount: albumAllowProgressiveDiscount,
        ...(editingAlbum ? {} : { status: 'PUBLISHED' as const }),
      };

      const album = editingAlbum
        ? await updateAlbum(editingAlbum.id, albumData)
        : await createAlbum(albumData);

      toast.success(editingAlbum ? 'Álbum atualizado com sucesso!' : 'Álbum criado com sucesso!', {
        description: editingAlbum
          ? `As alterações em ${album.name} foram salvas.`
          : `${album.name} foi adicionado à sua lista de álbuns.`,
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
          <DialogTitle>{editingAlbum ? 'Editar álbum' : 'Criar novo álbum'}</DialogTitle>
          <DialogDescription>
            {editingAlbum ? 'Atualize as informações do álbum.' : 'Preencha os dados do novo álbum'}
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

          <div className="space-y-2">
            <Label htmlFor="albumCoverImage">URL da imagem de capa</Label>
            <Input
              id="albumCoverImage"
              value={albumCoverImage}
              onChange={(e) => setAlbumCoverImage(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select
                value={albumCategory}
                onValueChange={(v) => setAlbumCategory(String(v ?? ''))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALBUM_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="albumPricePerPhoto">Preço por foto (R$)</Label>
              <Input
                id="albumPricePerPhoto"
                type="number"
                step="0.01"
                min="0"
                value={albumPricePerPhoto}
                onChange={(e) => setAlbumPricePerPhoto(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <Label className="text-sm text-muted-foreground">
              Download gratuito — Permitir download gratuito das fotos
            </Label>
            <Switch checked={albumAllowFreeDownload} onCheckedChange={setAlbumAllowFreeDownload} />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <Label className="text-sm text-muted-foreground">
              Desconto progressivo — ≥2 fotos 5%, ≥5 10%, ≥10 20%
            </Label>
            <Switch
              checked={albumAllowProgressiveDiscount}
              onCheckedChange={setAlbumAllowProgressiveDiscount}
            />
          </div>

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
            <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {editingAlbum ? 'Salvando...' : 'Criando...'}
                </>
              ) : editingAlbum ? (
                'Salvar alterações'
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
