'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from '@/lib/utils/toast';
import { Header } from '@/components/header';
import { ProtectedRoute } from '@/components/protected-route';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Calendar,
  Plus,
  ArrowUpRight,
  LayoutDashboard,
  Loader2,
  Pencil,
  Upload,
  Trash2,
  FolderPlus,
} from 'lucide-react';
import { fetchMyAlbums, deleteAlbum } from '@/lib/api';
import { ALBUM_DEFAULT_COVER_IMAGE } from '@/lib/api/albums';
import { AlbumCoverMedia } from '@/components/album-cover-media';
import type { Album } from '@/lib/types';
import { useAuth } from '@/lib/contexts/auth-context';
import { PhotoUpload } from '@/components/photo-upload';
import { AlbumFormDialog } from '@/components/album-form-dialog';
import { PhotoAIModal } from '@/components/photo-ai/photo-ai-modal';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { fetchAlbumCategoryOptions, getCategoryLabel } from '@/lib/album-categories';

export default function MeusAlbunsPage() {
  const { user } = useAuth();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateAlbumOpen, setIsCreateAlbumOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null);
  const [uploadAlbumId, setUploadAlbumId] = useState<string | null>(null);
  const [photoAIModalOpen, setPhotoAIModalOpen] = useState(false);
  const [photoAIAlbumPhotos, setPhotoAIAlbumPhotos] = useState<any[]>([]);
  const [currentAlbum, setCurrentAlbum] = useState<Album | null>(null);
  const [albumToDelete, setAlbumToDelete] = useState<Album | null>(null);
  const [parentForSubalbum, setParentForSubalbum] = useState<{ id: string; name: string } | null>(null);

  const loadAlbums = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await fetchMyAlbums();
      setAlbums(data);
    } catch (err) {
      console.error('Error loading albums:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlbums();
  }, [loadAlbums]);

  useEffect(() => {
    fetchAlbumCategoryOptions().catch(() => {});
  }, []);

  const myAlbums =
    user?.role === 'PHOTOGRAPHER' ? albums.filter((a) => a.photographerId === user.id) : [];

  /** Só álbuns raiz: pastas internas em "Sessões e datas" ao abrir o álbum principal */
  const rootAlbumsForList = myAlbums
    .filter((a) => !a.parentAlbumId)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const handleConfirmDeleteAlbum = async () => {
    if (!albumToDelete) return;
    try {
      await deleteAlbum(albumToDelete.id);
      toast.success('Álbum excluído');
      setAlbumToDelete(null);
      await loadAlbums();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir álbum');
    }
  };

  const handleAlbumSuccess = (album: Album) => {
    if (editingAlbum) {
      setAlbums((prev) => prev.map((a) => (a.id === album.id ? album : a)));
      setEditingAlbum(null);
    } else {
      setAlbums((prev) => [...prev, album]);
    }
    loadAlbums();
  };

  return (
    <ProtectedRoute allowedRoles={['PHOTOGRAPHER']}>
      <div className="flex min-h-screen flex-col bg-background">
        <Header />

        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl">
                <Calendar className="h-8 w-8 text-brand" />
                Meus álbuns
              </h1>
              <p className="mt-1 text-muted-foreground">
                Sua página. Crie, edite e envie fotos dos seus álbuns.
              </p>
              <p className="mt-1 max-w-xl text-xs text-muted-foreground">
                Sessões e datas (pastas) aparecem só dentro do álbum com pasta — abra o álbum principal para criar, editar ou enviar fotos nelas.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href="/dashboard">
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  Dashboard
                </Link>
              </Button>
              <Button size="sm" onClick={() => setIsCreateAlbumOpen(true)}>
                <Plus className="h-4 w-4" />
                Novo álbum
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : myAlbums.length === 0 ? (
            <Card className="border-border bg-card">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <Calendar className="h-12 w-12 text-muted-foreground" />
                <h2 className="mt-4 text-lg font-semibold">Nenhum álbum ainda</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Crie seu primeiro álbum para começar.
                </p>
                <Button className="mt-6" onClick={() => setIsCreateAlbumOpen(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Criar primeiro álbum
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid min-w-0 auto-rows-[1fr] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rootAlbumsForList.map((album) => {
                const isFolderRoot = Boolean(album.allowsSubalbums);
                const subCount = album.subalbumCount ?? 0;
                const categoryLabel = getCategoryLabel(album.category);
                return (
                <Card
                  key={album.id}
                  className="border-border bg-card flex h-full min-h-0 w-full min-w-0 flex-col gap-0 overflow-hidden shadow-sm"
                >
                  <div className="relative aspect-video shrink-0 overflow-hidden bg-secondary">
                    <AlbumCoverMedia
                      src={album.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
                      alt={album.name}
                      imageClassName="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-background/80 to-transparent" />
                    <Badge className="absolute right-2 top-2 z-10 bg-brand text-white border-0 shadow-sm">
                      {isFolderRoot
                        ? `${subCount} ${subCount === 1 ? 'pasta' : 'pastas'}`
                        : `${album.totalPhotos} fotos`}
                    </Badge>
                    {categoryLabel ? (
                      <Badge className="absolute right-2 bottom-2 z-10 max-w-[calc(100%-1rem)] bg-brand text-white border-0 shadow-sm line-clamp-1">
                        {categoryLabel}
                      </Badge>
                    ) : null}
                  </div>
                  <CardContent className="flex min-h-0 flex-1 flex-col p-4">
                    <div className="flex min-h-10 flex-wrap items-start gap-2">
                      <h3 className="min-w-0 flex-1 font-semibold leading-snug line-clamp-2">
                        {album.name}
                      </h3>
                      {album.allowsSubalbums ? (
                        <Badge variant="outline" className="shrink-0 text-xs">
                          Pasta
                        </Badge>
                      ) : null}
                    </div>
                    <p className="mt-1 min-h-10 line-clamp-2 text-sm text-muted-foreground">
                      {new Date(album.date).toLocaleDateString('pt-BR')} — {album.location}
                    </p>
                    <div className="mt-auto flex w-full min-w-0 flex-col gap-3 pt-4">
                      <div className="grid w-full min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
                        <Button variant="outline" size="sm" className="min-w-0 w-full cursor-pointer px-1" asChild>
                          <Link href={`/album/${album.id}`} className="flex items-center justify-center gap-1">
                            <ArrowUpRight className="h-4 w-4 shrink-0" />
                            Ver
                          </Link>
                        </Button>
                        <Button variant="outline" size="sm" className="min-w-0 w-full cursor-pointer px-1" onClick={() => setEditingAlbum(album)}>
                          <Pencil className="h-4 w-4 shrink-0" />
                          Editar
                        </Button>
                        {isFolderRoot ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="min-w-0 w-full cursor-not-allowed px-1 opacity-60"
                            disabled
                            title="Envie fotos apenas dentro de uma pasta"
                          >
                            <Upload className="h-4 w-4 shrink-0" />
                            Enviar
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="min-w-0 w-full cursor-pointer px-1"
                            onClick={() => setUploadAlbumId(album.id)}
                          >
                            <Upload className="h-4 w-4 shrink-0" />
                            Enviar
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-w-0 w-full cursor-pointer px-1 hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setAlbumToDelete(album)}
                        >
                          <Trash2 className="h-4 w-4 shrink-0" />
                          Excluir
                        </Button>
                      </div>
                      {isFolderRoot ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-full shrink-0"
                          onClick={() => setParentForSubalbum({ id: album.id, name: album.name })}
                        >
                          <FolderPlus className="mr-2 h-4 w-4" />
                          Nova pasta
                        </Button>
                      ) : (
                        <div className="h-9 shrink-0 sm:h-10" aria-hidden />
                      )}
                    </div>
                  </CardContent>
                </Card>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Album Form Dialogs */}
      <AlbumFormDialog
        open={isCreateAlbumOpen}
        onOpenChange={setIsCreateAlbumOpen}
        onSuccess={handleAlbumSuccess}
      />

      <AlbumFormDialog
        open={!!editingAlbum}
        onOpenChange={(open) => !open && setEditingAlbum(null)}
        editingAlbum={editingAlbum}
        onSuccess={handleAlbumSuccess}
      />

      <AlbumFormDialog
        open={!!parentForSubalbum}
        onOpenChange={(open) => !open && setParentForSubalbum(null)}
        parentForSubalbum={parentForSubalbum}
        onSuccess={(alb) => {
          handleAlbumSuccess(alb);
          setParentForSubalbum(null);
        }}
      />

      {/* Enviar fotos */}
      <Dialog open={!!uploadAlbumId} onOpenChange={(open) => !open && setUploadAlbumId(null)}>
        <DialogContent className="border-border bg-card w-[95vw] max-w-2xl max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-lg">
          <DialogHeader>
            <DialogTitle>Enviar fotos</DialogTitle>
            <DialogDescription>Selecione as fotos para enviar ao álbum.</DialogDescription>
          </DialogHeader>
          {uploadAlbumId && (
            <PhotoUpload
              albumId={uploadAlbumId}
              onUploadSuccess={async () => {
                setUploadAlbumId(null);
                await loadAlbums();
              }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadAlbumId(null)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de exclusão de álbum */}
      <ConfirmDialog
        open={!!albumToDelete}
        onOpenChange={(open) => !open && setAlbumToDelete(null)}
        title="Excluir álbum"
        description={
          albumToDelete
            ? `Tem certeza que deseja excluir o álbum "${albumToDelete.name}"?${
                (albumToDelete.subalbumCount ?? 0) > 0
                  ? (albumToDelete.subalbumCount ?? 0) === 1
                    ? ' A pasta interna também será excluída.'
                    : ` As ${albumToDelete.subalbumCount} pastas também serão excluídas.`
                  : ''
              } Esta ação não pode ser desfeita.`
            : ''
        }
        confirmText="Excluir"
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={handleConfirmDeleteAlbum}
      />

      {/* Modal Melhorar com IA */}
      {currentAlbum && (
        <PhotoAIModal
          isOpen={photoAIModalOpen}
          onClose={() => {
            setPhotoAIModalOpen(false);
            setCurrentAlbum(null);
          }}
          photos={photoAIAlbumPhotos}
          album={currentAlbum}
          onSuccess={async () => {
            await loadAlbums();
          }}
        />
      )}
    </ProtectedRoute>
  );
}
