import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  PAGE_HERO_STANDARD_INNER_CLASS,
  PAGE_HERO_UNDER_HEADER_CLASS,
} from '@/lib/page-layout';
import { HeroBlackMask } from '@/components/hero-black-mask';

type PageHeroProps = {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /**
   * home: tela principal (busca + chips);
   * standard: páginas públicas (planos, suporte, minhas fotos…);
   * compact: auth, checkout, legal.
   */
  size?: 'home' | 'standard' | 'compact';
  align?: 'center' | 'left';
  top?: ReactNode;
  underHeader?: boolean;
};

const TITLE_BASE = 'text-balance font-bold tracking-tight text-white';
const TITLE_HOME = 'text-4xl sm:text-5xl lg:text-6xl';
const TITLE_STANDARD = 'text-4xl sm:text-5xl lg:text-6xl';
const TITLE_COMPACT = 'text-3xl sm:text-4xl';

export function PageHero({
  title,
  description,
  children,
  size = 'standard',
  align = 'center',
  top,
  underHeader = true,
}: PageHeroProps) {
  const isHome = size === 'home';
  const isCompact = size === 'compact';
  const isStandard = size === 'standard';
  const isCenter = isStandard || isHome || align === 'center';

  return (
    <section
      className={cn(
        'relative flex overflow-hidden border-b border-border',
        isHome && 'min-h-[min(520px,88vh)] sm:min-h-[min(560px,90vh)]',
        isStandard && 'min-h-[360px] items-center sm:min-h-[400px]',
        isCompact && 'min-h-[220px] items-center sm:min-h-[260px]'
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
              ? isHome
                ? PAGE_HERO_UNDER_HEADER_CLASS
                : PAGE_HERO_STANDARD_INNER_CLASS
              : 'py-16 sm:py-20'
        )}
      >
        {top ? <div className="mb-4 flex justify-start text-white/90">{top}</div> : null}

        <div className={cn(isCenter ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-left')}>
          <h1
            className={cn(
              TITLE_BASE,
              isHome && TITLE_HOME,
              isStandard && TITLE_STANDARD,
              isCompact && TITLE_COMPACT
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
