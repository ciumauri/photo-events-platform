"use client"

import Image from "next/image"
import Link from "next/link"
import { useTheme } from "next-themes"
import { useEffect, useState } from "react"
import brandLogo from "@/public/logo.png"
import brandIcon from "@/public/logo_.png"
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
  { wrapper: string; image: string; icon: string; wordmark: string }
> = {
  header: {
    wrapper: "origin-left scale-[2.85] sm:scale-[3.05] lg:scale-[3.25]",
    image: "h-9 w-auto max-w-[12rem] object-contain object-left sm:h-10 lg:h-11",
    icon: "h-9 w-9 shrink-0 object-contain sm:h-10 sm:w-10 lg:h-11 lg:w-11",
    wordmark: "text-[1.35rem] font-bold leading-none tracking-tight sm:text-[1.5rem] lg:text-[1.65rem]",
  },
  default: {
    wrapper: "origin-left scale-[1.55] sm:scale-[1.7]",
    image: "h-11 w-auto max-w-[18rem] object-contain object-left sm:h-14",
    icon: "h-11 w-11 shrink-0 object-contain sm:h-12 sm:w-12",
    wordmark: "text-2xl font-bold leading-none tracking-tight sm:text-3xl",
  },
}

function LogoWordmarkDark({ className }: { className?: string }) {
  return (
    <span className={className} aria-hidden>
      <span className="text-[#FBFBF2]">registra</span>
      <span className="text-brand">aê</span>
    </span>
  )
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

  const lightLogo = (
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
  )

  const darkLogo = (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-2",
        size === "header" && "origin-left scale-[1.45] sm:scale-[1.55] lg:scale-[1.65]"
      )}
    >
      <Image
        src={brandIcon}
        alt=""
        width={256}
        height={256}
        priority={priority}
        className={styles.icon}
        aria-hidden
      />
      <LogoWordmarkDark className={styles.wordmark} />
      <span className="sr-only">Registraaê</span>
    </span>
  )

  const content = !mounted ? lightLogo : isDark ? darkLogo : lightLogo

  if (href) {
    return (
      <Link href={href} className={cn("inline-flex shrink-0 items-center overflow-visible", className)}>
        {content}
      </Link>
    )
  }

  return <span className={cn("inline-flex shrink-0 items-center overflow-visible", className)}>{content}</span>
}
