"use client"

import * as ProgressPrimitive from "@radix-ui/react-progress"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export interface ProgressProps
	extends ComponentProps<typeof ProgressPrimitive.Root> {
	value?: number
}

export function Progress({ className, value, ...props }: ProgressProps) {
	return (
		<ProgressPrimitive.Root
			data-slot="progress"
			className={twMerge(
				"relative h-4 w-full overflow-hidden rounded-full bg-secondary",
				className
			)}
			{...props}
		>
			<ProgressPrimitive.Indicator
				data-slot="progress-indicator"
				className="h-full w-full flex-1 bg-primary transition-all"
				style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
			/>
		</ProgressPrimitive.Root>
	)
}
