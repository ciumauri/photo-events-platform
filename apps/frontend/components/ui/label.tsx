"use client"

import * as LabelPrimitive from "@radix-ui/react-label"
import { tv, type VariantProps } from "tailwind-variants"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export const labelVariants = tv({
	base: [
		"text-sm font-medium leading-none",
		"peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
	],
})

export interface LabelProps
	extends ComponentProps<typeof LabelPrimitive.Root>,
		VariantProps<typeof labelVariants> {}

export function Label({ className, ...props }: LabelProps) {
	return (
		<LabelPrimitive.Root
			data-slot="label"
			className={twMerge(labelVariants(), className)}
			{...props}
		/>
	)
}
