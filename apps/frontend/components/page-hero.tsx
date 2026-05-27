import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { PAGE_HERO_UNDER_HEADER_CLASS } from '@/lib/page-layout';
import { HeroBlackMask } from '@/components/hero-black-mask';

type PageHeroProps = {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /**
   * home: tela principal (busca + chips);
   * standard | compact: mesmo tamanho do hero de cadastro/login.
   */
  size?: 'home' | 'standard' | 'compact';
  align?: 'center' | 'left';
  top?: ReactNode;
  underHeader?: boolean;
};

const TITLE_BASE = 'text-balance font-bold tracking-tight text-white';
const TITLE_HOME = 'text-4xl sm:text-5xl lg:text-6xl';
/** Título das páginas internas (igual /cadastro). */
const TITLE_PAGE = 'text-3xl sm:text-4xl';

const COMPACT_SECTION_CLASS = 'min-h-[220px] items-center sm:min-h-[260px]';
const COMPACT_INNER_CLASS = 'pt-28 pb-10 sm:pt-32 sm:pb-12';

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
  const isCompactLike = size === 'compact' || size === 'standard';
  const isCenter = isCompactLike ? align === 'center' : isHome || align === 'center';

  return (
    <section
      className={cn(
        'relative flex overflow-hidden border-b border-border',
        isHome && 'min-h-[min(520px,88vh)] sm:min-h-[min(560px,90vh)]',
        isCompactLike && COMPACT_SECTION_CLASS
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
          isHome
            ? underHeader
              ? PAGE_HERO_UNDER_HEADER_CLASS
              : 'py-16 sm:py-20'
            : isCompactLike
              ? underHeader
                ? COMPACT_INNER_CLASS
                : 'py-10 sm:py-12'
              : 'py-16 sm:py-20'
        )}
      >
        {top ? <div className="mb-4 flex justify-start text-white/90">{top}</div> : null}

        <div className={cn(isCenter ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl text-left')}>
          <h1 className={cn(TITLE_BASE, isHome ? TITLE_HOME : TITLE_PAGE)}>{title}</h1>
          {description ? (
            <p
              className={cn(
                'mt-4 text-pretty font-normal text-white/80 sm:mt-6',
                isHome ? 'mx-auto max-w-2xl text-lg sm:text-xl' : 'text-base sm:text-lg',
                isCenter && 'mx-auto max-w-2xl',
                !isCenter && 'mx-0'
              )}
            >
              {description}
            </p>
          ) : null}
        </div>

        {children ? (
          <div className={cn('mt-4', isCenter && 'mx-auto max-w-2xl')}>{children}</div>
        ) : null}
      </div>
    </section>
  );
}
