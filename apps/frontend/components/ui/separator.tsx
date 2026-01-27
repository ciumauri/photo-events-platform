"use client"

import * as SeparatorPrimitive from "@radix-ui/react-separator"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export interface SeparatorProps
	extends ComponentProps<typeof SeparatorPrimitive.Root> {
	orientation?: "horizontal" | "vertical"
	decorative?: boolean
}

export function Separator({
	className,
	orientation = "horizontal",
	decorative = true,
	...props
}: SeparatorProps) {
	return (
		<SeparatorPrimitive.Root
			data-slot="separator"
			decorative={decorative}
			orientation={orientation}
			className={twMerge(
				"shrink-0 bg-border",
				orientation === "horizontal" ? "h-[1px] w-full" : "h-full w-[1px]",
				className
			)}
			{...props}
		/>
	)
}
