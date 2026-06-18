'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Clock,
  Images,
  MapPin,
  Tag,
  Upload,
  User,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlbumCoverMedia } from '@/components/album-cover-media';
import { ALBUM_DEFAULT_COVER_IMAGE } from '@/lib/api/albums';
import {
  enrollmentStatusLabel,
  type EventEnrollmentView,
  type EnrollmentStatus,
  enrollmentStatusBadgeClass,
} from '@/lib/api/event-enrollments';
import { getCategoryLabel } from '@/lib/album-categories';
import { CARD_COVER_SIZES } from '@/lib/page-layout';
import { eventPriceLabel } from '@/lib/event-pricing';
import { cn } from '@/lib/utils';

function formatEventDateTime(start: Date, end?: Date | null): string {
  const datePart = start.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const startTime = start.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (end) {
    const endTime = end.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${datePart} — ${startTime} às ${endTime}`;
  }
  return `${datePart} — ${startTime}`;
}

function statusBadgeClass(status: EnrollmentStatus): string {
  return enrollmentStatusBadgeClass(status);
}

interface EnrollmentCardProps {
  enrollment: EventEnrollmentView;
}

export function EnrollmentCard({ enrollment }: EnrollmentCardProps) {
  const [dateTimeLabel, setDateTimeLabel] = useState('');
  const categoryLabel = getCategoryLabel(enrollment.eventCategorySlug || '');
  const organizerDisplay = (enrollment.organizerName || enrollment.organizerSlug || '').trim();
  const title = enrollment.eventName || 'Evento';
  const priceLabel = eventPriceLabel({
    allowFreeDownload: enrollment.eventAllowFreeDownload,
    pricePerPhoto: enrollment.eventPricePerPhoto,
    pricePerPhotoMax: enrollment.eventPricePerPhotoMax,
  });

  useEffect(() => {
    if (enrollment.eventStartDate) {
      setDateTimeLabel(
        formatEventDateTime(enrollment.eventStartDate, enrollment.eventEndDate)
      );
    }
  }, [enrollment.eventStartDate, enrollment.eventEndDate]);

  return (
    <Card className="flex h-full flex-col gap-0 overflow-hidden rounded-xl border border-border/80 bg-card p-0 shadow-sm">
      <div className="relative aspect-square w-full overflow-hidden bg-secondary">
        <AlbumCoverMedia
          src={enrollment.eventCoverImage || ALBUM_DEFAULT_COVER_IMAGE}
          alt={title}
          imageClassName="object-contain"
          sizes={CARD_COVER_SIZES}
        />
        <Badge
          className={cn(
            'absolute right-3 top-3 z-10 border shadow-sm',
            statusBadgeClass(enrollment.status)
          )}
        >
          {enrollmentStatusLabel(enrollment.status)}
        </Badge>
        {categoryLabel ? (
          <Badge className="absolute left-3 top-3 z-10 border-0 bg-brand text-brand-foreground shadow-sm">
            {categoryLabel}
          </Badge>
        ) : null}
      </div>

      <CardContent className="flex flex-col gap-3 p-4">
        <h2 className="line-clamp-2 text-base font-semibold leading-snug">{title}</h2>

        <ul className="space-y-2 text-sm text-muted-foreground">
          {enrollment.eventLocation ? (
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span className="line-clamp-2">{enrollment.eventLocation}</span>
            </li>
          ) : null}
          {dateTimeLabel ? (
            <li className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{dateTimeLabel}</span>
            </li>
          ) : null}
          {priceLabel ? (
            <li className="flex items-start gap-2">
              <Tag className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>{priceLabel}</span>
            </li>
          ) : null}
          {(enrollment.albumCount ?? 0) > 0 ? (
            <li className="flex items-start gap-2">
              <Images className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                {enrollment.albumCount}{' '}
                {enrollment.albumCount === 1 ? 'álbum' : 'álbuns'} no evento
              </span>
            </li>
          ) : null}
          <li className="flex items-start gap-2">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>
              Inscrito em {enrollment.createdAt.toLocaleDateString('pt-BR')}
              {enrollment.reviewedAt
                ? ` · analisado em ${enrollment.reviewedAt.toLocaleDateString('pt-BR')}`
                : ''}
            </span>
          </li>
        </ul>

        {organizerDisplay ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted">
              <User className="h-3.5 w-3.5" aria-hidden />
            </span>
            <span className="truncate">
              Organizador:{' '}
              {enrollment.organizerSlug ? (
                <Link
                  href={`/${enrollment.organizerSlug}`}
                  className="font-medium text-foreground hover:text-brand"
                >
                  {organizerDisplay}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{organizerDisplay}</span>
              )}
            </span>
          </div>
        ) : null}

        <div className="mt-auto border-t border-border/60 pt-3">
          {enrollment.status === 'APPROVED' ? (
            <Button className="w-full" size="sm" asChild>
              <Link href="/eventos?tab=enviar">
                <Upload className="mr-2 h-4 w-4" />
                Enviar fotos
              </Link>
            </Button>
          ) : enrollment.status === 'PENDING' ? (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-xs text-amber-900 dark:text-amber-100">
              O organizador precisa aprovar sua inscrição antes do envio de fotos.
            </div>
          ) : (
            <Button className="w-full" size="sm" variant="outline" asChild>
              <Link href="/eventos?tab=disponiveis">Buscar outros eventos</Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
