'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { ImageIcon } from 'lucide-react';
import { ALBUM_DEFAULT_COVER_IMAGE } from '@/lib/api/albums';
import { cn, shouldUseUnoptimizedImage } from '@/lib/utils';

/** URLs presigned / remotas — o resto (path local, vazio) usa ilustração inline (next/image falha com SVG em muitos setups). */
export function isAlbumCoverRemoteUrl(src: string | undefined | null): boolean {
  const s = (src || '').trim();
  return s.startsWith('http://') || s.startsWith('https://');
}

export function AlbumEmptyCoverIllustration({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center border-t-[3px] border-brand',
        'bg-card bg-linear-to-b from-secondary via-muted to-card',
        className
      )}
      role="img"
      aria-label="Este álbum ainda não tem fotos"
    >
      <div className="mb-3 flex h-18 w-18 items-center justify-center rounded-full border-2 border-border bg-background/80 dark:border-zinc-500/80 dark:bg-zinc-900/50">
        <ImageIcon className="h-9 w-9 text-muted-foreground" strokeWidth={1.5} />
      </div>
      <p className="px-6 text-center text-sm italic text-foreground/80">
        Este álbum ainda não tem fotos.
      </p>
      <p className="mt-2 max-w-[16rem] px-4 text-center text-xs leading-snug text-muted-foreground">
        A capa aparece automaticamente após o primeiro envio.
      </p>
    </div>
  );
}

export type AlbumCoverDisplayMode = 'photo' | 'empty';

type AlbumCoverMediaProps = {
  src: string;
  alt: string;
  imageClassName?: string;
  sizes?: string;
  priority?: boolean;
  /** Chamado quando a capa exibida muda (foto remota vs placeholder sem fotos). */
  onDisplayModeChange?: (mode: AlbumCoverDisplayMode) => void;
};

/**
 * Capa: remoto → next/image; local/vazio/SVG padrão → ilustração (evita área preta com next/image + SVG).
 */
export function AlbumCoverMedia({
  src,
  alt,
  imageClassName = 'object-cover',
  sizes,
  priority,
  onDisplayModeChange,
}: AlbumCoverMediaProps) {
  const normalized = src.trim() || ALBUM_DEFAULT_COVER_IMAGE;
  const [showRemote, setShowRemote] = useState(() => isAlbumCoverRemoteUrl(normalized));

  useEffect(() => {
    const n = src.trim() || ALBUM_DEFAULT_COVER_IMAGE;
    setShowRemote(isAlbumCoverRemoteUrl(n));
  }, [src]);

  useEffect(() => {
    onDisplayModeChange?.(showRemote ? 'photo' : 'empty');
  }, [showRemote, onDisplayModeChange]);

  if (!showRemote) {
    return <AlbumEmptyCoverIllustration className="absolute inset-0" />;
  }

  return (
    <Image
      src={normalized}
      alt={alt}
      fill
      className={imageClassName}
      sizes={sizes}
      priority={priority}
      unoptimized={shouldUseUnoptimizedImage(normalized)}
      onError={() => setShowRemote(false)}
    />
  );
}
