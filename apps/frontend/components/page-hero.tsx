import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { PAGE_HERO_UNDER_HEADER_CLASS } from '@/lib/page-layout';
import { HeroBlackMask } from '@/components/hero-black-mask';

type PageHeroProps = {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** default: hero alto; compact: páginas legais / auth */
  size?: 'default' | 'compact';
  align?: 'center' | 'left';
  /** Conteúdo acima do título (ex.: botão voltar) */
  top?: ReactNode;
  /** Hero começa no topo da página, por baixo do header transparente. */
  underHeader?: boolean;
};

export function PageHero({
  title,
  description,
  children,
  size = 'default',
  align = 'center',
  top,
  underHeader = true,
}: PageHeroProps) {
  const isCompact = size === 'compact';
  const isCenter = align === 'center';

  return (
    <section
      className={cn(
        'relative flex items-center overflow-hidden border-b border-border',
        isCompact ? 'min-h-[220px] sm:min-h-[260px]' : 'min-h-[380px]'
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/background.png')" }}
        aria-hidden
      />

      <HeroBlackMask />

      <div
        className={cn(
          'relative z-10 mx-auto w-full max-w-400 px-4 sm:px-6 lg:px-8 xl:px-10',
          isCompact
            ? underHeader
              ? 'pt-28 pb-10 sm:pt-32 sm:pb-12'
              : 'py-10 sm:py-12'
            : underHeader
              ? PAGE_HERO_UNDER_HEADER_CLASS
              : 'py-16 sm:py-20'
        )}
      >
        {top ? <div className="mb-4 text-white/90">{top}</div> : null}

        <div className={cn(isCenter ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-left')}>
          <h1
            className={cn(
              'text-balance font-bold tracking-tight text-white',
              isCompact ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl lg:text-6xl'
            )}
          >
            {title}
          </h1>
          {description ? (
            <p
              className={cn(
                'mt-4 text-pretty font-normal text-white/80 sm:mt-6',
                isCompact ? 'text-base sm:text-lg' : 'mx-auto max-w-2xl text-lg sm:text-xl',
                !isCenter && 'mx-0'
              )}
            >
              {description}
            </p>
          ) : null}
        </div>

        {children ? (
          <div className={cn('mt-8', isCenter && 'mx-auto max-w-2xl')}>{children}</div>
        ) : null}
      </div>
    </section>
  );
}
