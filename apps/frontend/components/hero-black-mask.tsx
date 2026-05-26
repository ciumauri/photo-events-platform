import { cn } from '@/lib/utils';

/** Máscara escura fixa sobre fotos do hero (legível em qualquer tema), estilo concorrente. */
export function HeroBlackMask({ className }: { className?: string }) {
  return (
    <>
      <div
        className={cn('pointer-events-none absolute inset-0 bg-black/50', className)}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/55 via-black/45 to-black/55"
        aria-hidden
      />
    </>
  );
}
