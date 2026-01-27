"use client"

import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export interface ScrollAreaProps
	extends ComponentProps<typeof ScrollAreaPrimitive.Root> {}

export function ScrollArea({ className, children, ...props }: ScrollAreaProps) {
	return (
		<ScrollAreaPrimitive.Root
			data-slot="scroll-area"
			className={twMerge("relative overflow-hidden", className)}
			{...props}
		>
			<ScrollAreaPrimitive.Viewport
				data-slot="scroll-area-viewport"
				className="h-full w-full rounded-[inherit]"
			>
				{children}
			</ScrollAreaPrimitive.Viewport>
			<ScrollBar />
			<ScrollAreaPrimitive.Corner />
		</ScrollAreaPrimitive.Root>
	)
}

export interface ScrollBarProps
	extends ComponentProps<typeof ScrollAreaPrimitive.ScrollAreaScrollbar> {
	orientation?: "vertical" | "horizontal"
}

export function ScrollBar({
	className,
	orientation = "vertical",
	...props
}: ScrollBarProps) {
	return (
		<ScrollAreaPrimitive.ScrollAreaScrollbar
			data-slot="scroll-area-scrollbar"
			orientation={orientation}
			className={twMerge(
				"flex touch-none select-none transition-colors",
				orientation === "vertical" &&
					"h-full w-2.5 border-l border-l-transparent p-[1px]",
				orientation === "horizontal" &&
					"h-2.5 flex-col border-t border-t-transparent p-[1px]",
				className
			)}
			{...props}
		>
			<ScrollAreaPrimitive.ScrollAreaThumb
				data-slot="scroll-area-thumb"
				className="relative flex-1 rounded-full bg-border"
			/>
		</ScrollAreaPrimitive.ScrollAreaScrollbar>
	)
}
