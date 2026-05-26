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

const sizeStyles: Record<SiteLogoSize, { wrapper: string; image: string }> = {
  header: {
    wrapper: "origin-left scale-[2.85] sm:scale-[3.05] lg:scale-[3.25]",
    image: "h-9 w-auto max-w-[12rem] object-contain object-left sm:h-10 lg:h-11",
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

  const image = (
    <span className={cn("inline-flex shrink-0 items-center", styles.wrapper)}>
      <Image
        src={src}
        alt="Registraaê"
        width={src.width}
        height={src.height}
        priority={priority}
        className={cn(styles.image, imageClassName)}
      />
    </span>
  )

  const content = !mounted ? (
    <span className={cn("inline-flex shrink-0 items-center", styles.wrapper)}>
      <Image
        src={brandLogo}
        alt="Registraaê"
        width={brandLogo.width}
        height={brandLogo.height}
        priority={priority}
        className={cn(styles.image, imageClassName)}
      />
    </span>
  ) : (
    image
  )

  if (href) {
    return (
      <Link href={href} className={cn("inline-flex shrink-0 items-center overflow-visible", className)}>
        {content}
      </Link>
    )
  }

  return <span className={cn("inline-flex shrink-0 items-center overflow-visible", className)}>{content}</span>
}
