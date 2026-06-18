'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Images,
  MapPin,
  Tag,
  User,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlbumCoverMedia } from '@/components/album-cover-media';
import { ALBUM_DEFAULT_COVER_IMAGE } from '@/lib/api/albums';
import type { Event } from '@/lib/api/events';
import {
  enrollmentStatusBadgeClass,
  enrollmentStatusLabel,
  type EnrollmentStatus,
} from '@/lib/api/event-enrollments';
import { getCategoryLabel } from '@/lib/album-categories';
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

function formatPriceBrl(value: number): string {
  return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function eventPriceLabel(event: Event): string | null {
  if (event.allowFreeDownload) return 'Download gratuito';
  if (event.pricePerPhoto != null && Number.isFinite(event.pricePerPhoto)) {
    return `R$ ${formatPriceBrl(event.pricePerPhoto)} por foto vendida`;
  }
  return null;
}

interface EventCardProps {
  event: Event;
  enrollmentStatus?: EnrollmentStatus | null;
  isOrganizer?: boolean;
  enrolling?: boolean;
  onOpenDetail: () => void;
}

export function EventCard({
  event,
  enrollmentStatus = null,
  isOrganizer = false,
  enrolling,
  onOpenDetail,
}: EventCardProps) {
  const [dateTimeLabel, setDateTimeLabel] = useState('');
  const categoryLabel = getCategoryLabel(event.categorySlug || event.category);
  const organizerDisplay = (event.organizerName || event.organizerSlug || '').trim();
  const priceLabel = eventPriceLabel(event);
  const isEnrolled =
    enrollmentStatus === "PENDING" || enrollmentStatus === "APPROVED";

  useEffect(() => {
    setDateTimeLabel(formatEventDateTime(event.startDate, event.endDate));
  }, [event.startDate, event.endDate]);

  return (
    <Card
      className="group cursor-pointer gap-0 overflow-hidden rounded-xl border border-border/80 bg-card p-0 shadow-sm transition-all hover:border-brand/30 hover:shadow-md"
      onClick={onOpenDetail}
      role="button"
      tabIndex={0}
      aria-label={`Ver evento: ${event.name}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail();
        }
      }}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-secondary">
        <AlbumCoverMedia
          src={event.coverImage || ALBUM_DEFAULT_COVER_IMAGE}
          alt={event.name}
          imageClassName="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
        {categoryLabel ? (
          <Badge className="absolute right-3 top-3 z-10 border-0 bg-brand px-2 py-0.5 text-[11px] font-medium text-brand-foreground shadow-sm">
            {categoryLabel}
          </Badge>
        ) : null}
        {isEnrolled ? (
          <Badge
            variant="secondary"
            className="absolute left-3 top-3 z-10 border-0 bg-card/95 px-2 py-0.5 text-[11px] font-medium shadow-sm backdrop-blur-sm"
          >
            Inscrito
          </Badge>
        ) : null}
      </div>

      <CardContent className="flex flex-col gap-3 p-4">
        <h2 className="line-clamp-2 text-base font-semibold leading-snug tracking-tight text-foreground">
          {event.name}
        </h2>

        <ul className="space-y-2 text-sm text-muted-foreground">
          {event.location ? (
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-foreground/60" aria-hidden />
              <span className="line-clamp-2">{event.location}</span>
            </li>
          ) : null}
          <li className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-foreground/60" aria-hidden />
            <span>{dateTimeLabel}</span>
          </li>
          {priceLabel ? (
            <li className="flex items-start gap-2">
              <Tag className="mt-0.5 h-4 w-4 shrink-0 text-foreground/60" aria-hidden />
              <span>{priceLabel}</span>
            </li>
          ) : null}
          {event.albumCount > 0 ? (
            <li className="flex items-start gap-2">
              <Images className="mt-0.5 h-4 w-4 shrink-0 text-foreground/60" aria-hidden />
              <span>
                {event.albumCount} {event.albumCount === 1 ? 'álbum' : 'álbuns'}
              </span>
            </li>
          ) : null}
        </ul>

        <div
          className={cn(
            'mt-auto flex items-center gap-2 border-t border-border/60 pt-3',
            isEnrolled ? 'justify-between' : 'justify-between'
          )}
        >
          {organizerDisplay ? (
            event.organizerSlug ? (
              <Link
                href={`/${event.organizerSlug}`}
                onClick={(e) => e.stopPropagation()}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-md transition-colors hover:text-brand"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
                  <User className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                </span>
                <span className="truncate text-xs font-medium text-foreground">{organizerDisplay}</span>
              </Link>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
                  <User className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                </span>
                <span className="truncate text-xs font-medium text-foreground">{organizerDisplay}</span>
              </div>
            )
          ) : (
            <span />
          )}

          {isOrganizer ? (
            <Badge variant="outline" className="shrink-0 text-[11px]">
              Seu evento
            </Badge>
          ) : enrollmentStatus ? (
            <Badge
              variant="outline"
              className={cn(
                "shrink-0 border text-[11px]",
                enrollmentStatusBadgeClass(enrollmentStatus),
              )}
            >
              {enrollmentStatusLabel(enrollmentStatus)}
            </Badge>
          ) : (
            <Button
              size="sm"
              className="h-8 shrink-0 rounded-lg px-3 text-xs"
              disabled={enrolling}
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail();
              }}
            >
              Inscrever-se
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
