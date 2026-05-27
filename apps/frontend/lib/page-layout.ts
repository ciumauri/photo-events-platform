/** Classes partilhadas pelo layout das páginas (hero + conteúdo). */

export const PAGE_SHELL_CLASS =
  "flex flex-col min-h-screen bg-background text-foreground antialiased font-sans"

export const PAGE_MAIN_CLASS =
  "mx-auto w-full max-w-[100rem] flex-1 px-4 py-8 sm:px-6 lg:px-8 xl:px-10"

export const PAGE_MAIN_NARROW_CLASS =
  "mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 lg:px-8 xl:px-10"

export const PAGE_MAIN_FORM_CLASS =
  "mx-auto flex w-full max-w-[100rem] flex-1 items-center justify-center px-4 py-8 sm:px-6 lg:px-8 xl:px-10"

/** Altura do header fixo — compensar conteúdo que não usa PageHero. */
export const PAGE_HEADER_OFFSET_CLASS = "pt-17 sm:pt-18 lg:pt-20"

/** Espaço superior do hero quando o header transparente sobrepõe o mosaico (home com busca). */
export const PAGE_HERO_UNDER_HEADER_CLASS =
  "pt-32 pb-16 sm:pt-36 sm:pb-20 lg:pt-44 lg:pb-20"

/** Hero interno das páginas de marketing (planos, suporte, minhas fotos, etc.). */
export const PAGE_HERO_STANDARD_INNER_CLASS =
  "pt-32 pb-14 sm:pt-36 sm:pb-16 lg:pt-40 lg:pb-16"
