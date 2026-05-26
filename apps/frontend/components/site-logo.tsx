"use client"

import Image from "next/image"
import Link from "next/link"
import { useTheme } from "next-themes"
import { useEffect, useState } from "react"
import brandLogo from "@/public/logo.png"
import brandLogoDark from "@/public/logo_d.png"
import { cn } from "@/lib/utils"

type SiteLogoSize = "header" | "default"

type SiteLogoProps = {
  href?: string
  className?: string
  imageClassName?: string
  priority?: boolean
  /** header: preenche a barra superior (compensa margem no PNG) */
  size?: SiteLogoSize
}

const sizeStyles: Record<
  SiteLogoSize,
  { wrapper: string; image: string; link?: string }
> = {
  header: {
    /** Largura fixa reserva espaço no flex (o scale não altera o layout). */
    link: "relative z-10 block h-9 w-[9.75rem] shrink-0 overflow-hidden sm:h-10 sm:w-[11.5rem] lg:h-11 lg:w-[13.5rem]",
    wrapper:
      "absolute left-0 top-1/2 inline-flex -translate-y-1/2 origin-left scale-[2.85] sm:scale-[3.05] lg:scale-[3.25]",
    image: "h-9 w-auto object-contain object-left sm:h-10 lg:h-11",
  },
  default: {
    wrapper: "origin-left scale-[1.55] sm:scale-[1.7]",
    image: "h-11 w-auto max-w-[18rem] object-contain object-left sm:h-14",
  },
}

export function SiteLogo({
  href,
  className,
  imageClassName,
  priority = false,
  size = "default",
}: SiteLogoProps) {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const styles = sizeStyles[size]

  useEffect(() => {
    setMounted(true)
  }, [])

  const isDark = mounted && resolvedTheme === "dark"
  const src = isDark ? brandLogoDark : brandLogo

  const isHeader = size === "header"

  const imageNode = (logoSrc: typeof brandLogo) => (
    <span className={cn(!isHeader && "inline-flex shrink-0 items-center", styles.wrapper)}>
      <Image
        src={logoSrc}
        alt="Registraaê"
        width={logoSrc.width}
        height={logoSrc.height}
        priority={priority}
        className={cn(styles.image, imageClassName)}
      />
    </span>
  )

  const content = !mounted ? imageNode(brandLogo) : imageNode(src)

  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          isHeader ? styles.link : "inline-flex shrink-0 items-center overflow-visible",
          className
        )}
      >
        {content}
      </Link>
    )
  }

  return (
    <span
      className={cn(
        isHeader ? styles.link : "inline-flex shrink-0 items-center overflow-visible",
        className
      )}
    >
      {content}
    </span>
  )
}
