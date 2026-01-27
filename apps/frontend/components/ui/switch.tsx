"use client"

import * as SwitchPrimitives from "@radix-ui/react-switch"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export interface SwitchProps
	extends ComponentProps<typeof SwitchPrimitives.Root> {}

export function Switch({ className, ...props }: SwitchProps) {
	return (
		<SwitchPrimitives.Root
			data-slot="switch"
			className={twMerge(
				"peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
				className
			)}
			{...props}
		>
			<SwitchPrimitives.Thumb
				data-slot="switch-thumb"
				className={twMerge(
					"pointer-events-none block h-5 w-5 rounded-full bg-background shadow-lg ring-0 transition-transform data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0"
				)}
			/>
		</SwitchPrimitives.Root>
	)
}
