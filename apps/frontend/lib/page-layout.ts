/** Classes partilhadas pelo layout das páginas (header, hero, main, footer). */

export const PAGE_SHELL_CLASS =
  "flex flex-col min-h-screen bg-background text-foreground antialiased font-sans"

/** Largura máxima alinhada em header, hero, main e footer. */
export const PAGE_CONTENT_MAX_CLASS = "max-w-[100rem]"

/**
 * Margens laterais da página (gutter).
 * Valores generosos para respirar como vitrines de referência (Banlek etc.).
 */
export const PAGE_GUTTER_CLASS =
  "px-5 sm:px-8 md:px-10 lg:px-14 xl:px-16 2xl:px-20"

/** Padding vertical do `<main>`. */
export const PAGE_MAIN_PY_CLASS = "py-10 sm:py-12 lg:py-14"

export const PAGE_MAIN_CLASS = [
  "mx-auto w-full flex-1",
  PAGE_CONTENT_MAX_CLASS,
  PAGE_MAIN_PY_CLASS,
  PAGE_GUTTER_CLASS,
].join(" ")

export const PAGE_MAIN_NARROW_CLASS = [
  "mx-auto w-full max-w-4xl flex-1",
  PAGE_MAIN_PY_CLASS,
  PAGE_GUTTER_CLASS,
].join(" ")

export const PAGE_MAIN_FORM_CLASS = [
  "mx-auto flex w-full flex-1 items-center justify-center",
  PAGE_CONTENT_MAX_CLASS,
  PAGE_MAIN_PY_CLASS,
  PAGE_GUTTER_CLASS,
].join(" ")

/** Container interno do PageHero (mesmo gutter e largura que o main). */
export const PAGE_HERO_CONTAINER_CLASS = [
  "relative z-10 mx-auto w-full",
  PAGE_CONTENT_MAX_CLASS,
  PAGE_GUTTER_CLASS,
].join(" ")

/** Espaço vertical entre blocos/seções dentro do main. */
export const PAGE_SECTION_SPACING_CLASS = "mb-8 sm:mb-10 lg:mb-12"

/** Altura do header fixo — compensar conteúdo que não usa PageHero. */
export const PAGE_HEADER_OFFSET_CLASS = "pt-17 sm:pt-18 lg:pt-20"

/** Espaço do hero da home (busca + chips). */
export const PAGE_HERO_HOME_INNER_CLASS =
  "pt-28 pb-14 sm:pt-32 sm:pb-16 lg:pt-36 lg:pb-20"

/**
 * Grid responsivo de cards (vitrine): 1 col mobile → 2 sm → 4 lg/xl (desktop) → 5 2xl → 6 ultrawide.
 * Mantém 4 colunas na maioria dos desktops; só aumenta em telas bem largas.
 */
export const CARD_GRID_CLASS =
  "grid min-w-0 auto-rows-[1fr] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 min-[1920px]:grid-cols-6"

/** Atributo `sizes` para capas em grid de cards. */
export const CARD_COVER_SIZES =
  "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1536px) 25vw, 20vw"
