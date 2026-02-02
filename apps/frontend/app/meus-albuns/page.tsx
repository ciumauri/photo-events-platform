'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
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
  Sparkles,
} from 'lucide-react';
import { fetchAlbums } from '@/lib/api';
import type { Album } from '@/lib/types';
import { useAuth } from '@/lib/contexts/auth-context';
import { PhotoUpload } from '@/components/photo-upload';
import { AlbumFormDialog } from '@/components/album-form-dialog';
import { NanoBananaModal } from '@/components/NanoBanana/NanoBananaModal';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function MeusAlbunsPage() {
  const { user } = useAuth();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreateAlbumOpen, setIsCreateAlbumOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<Album | null>(null);
  const [uploadAlbumId, setUploadAlbumId] = useState<string | null>(null);
  const [nanoBananaModalOpen, setNanoBananaModalOpen] = useState(false);
  const [nanoBananaAlbumPhotos, setNanoBananaAlbumPhotos] = useState<any[]>([]);
  const [currentAlbum, setCurrentAlbum] = useState<Album | null>(null);

  const loadAlbums = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await fetchAlbums();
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

  const myAlbums =
    user?.role === 'PHOTOGRAPHER' ? albums.filter((a) => a.photographerId === user.id) : [];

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
                <Calendar className="h-8 w-8 text-accent" />
                Meus álbuns
              </h1>
              <p className="mt-1 text-muted-foreground">
                Sua página. Crie, edite e envie fotos dos seus álbuns.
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
                <Plus className="mr-2 h-4 w-4" />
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {myAlbums.map((album) => (
                <Card key={album.id} className="border-border bg-card">
                  <div className="relative aspect-video overflow-hidden rounded-t-lg">
                    <Image
                      src={album.coverImage || '/placeholder.svg'}
                      alt={album.name}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-background/80 to-transparent" />
                    <Badge className="absolute right-2 top-2 bg-accent text-accent-foreground">
                      {album.totalPhotos} fotos
                    </Badge>
                  </div>
                  <CardContent className="p-4">
                    <h3 className="font-semibold line-clamp-1">{album.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {new Date(album.date).toLocaleDateString('pt-BR')} — {album.location}
                    </p>
                    <div className="mt-4 flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1" asChild>
                        <Link href={`/album/${album.id}`}>
                          <ArrowUpRight className="mr-1 h-4 w-4" />
                          Ver
                        </Link>
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setEditingAlbum(album)}>
                        <Pencil className="mr-1 h-4 w-4" />
                        Editar
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setUploadAlbumId(album.id)}
                      >
                        <Upload className="mr-1 h-4 w-4" />
                        Enviar
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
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
              onProcessWithAI={(photoIds) => {
                // Achar álbum atual
                const album = albums.find(a => a.id === uploadAlbumId);
                if (album) {
                  setCurrentAlbum(album);
                  setNanoBananaAlbumPhotos(
                    photoIds.map(id => ({
                      id,
                      albumId: uploadAlbumId,
                    }))
                  );
                  setNanoBananaModalOpen(true);
                  setUploadAlbumId(null);
                }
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

      {/* Nano Banana Modal */}
      {currentAlbum && (
        <NanoBananaModal
          isOpen={nanoBananaModalOpen}
          onClose={() => {
            setNanoBananaModalOpen(false);
            setCurrentAlbum(null);
          }}
          photos={nanoBananaAlbumPhotos}
          album={currentAlbum}
          onSuccess={async () => {
            await loadAlbums();
          }}
        />
      )}
    </ProtectedRoute>
  );
}
