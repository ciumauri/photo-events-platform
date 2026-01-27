"use client"

import { RadioGroup as RadioGroupBase } from "@base-ui/react/radio-group"
import { Radio } from "@base-ui/react/radio"
import { Circle } from "lucide-react"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"
import { useRef, useEffect } from "react"

export interface RadioGroupProps extends ComponentProps<typeof RadioGroupBase> {}

export function RadioGroup({ className, ...props }: RadioGroupProps) {
	return (
		<RadioGroupBase
			data-slot="radio-group"
			className={twMerge("grid gap-2", className)}
			{...props}
		/>
	)
}

export interface RadioGroupItemProps extends ComponentProps<typeof Radio.Root> {
	value: string
	id?: string
}

export function RadioGroupItem({ className, value, id, ...props }: RadioGroupItemProps) {
	const inputRef = useRef<HTMLInputElement>(null)

	useEffect(() => {
		if (id && inputRef.current) {
			inputRef.current.id = id
		}
	}, [id])

	return (
		<Radio.Root
			data-slot="radio-group-item"
			value={value}
			inputRef={inputRef}
			className={twMerge(
				"aspect-square h-4 w-4 rounded-full border border-primary text-primary ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
				className
			)}
			{...props}
		>
			<Radio.Indicator
				data-slot="radio-group-indicator"
				className="flex items-center justify-center"
			>
				<Circle className="size-2.5 fill-current text-current" />
			</Radio.Indicator>
		</Radio.Root>
	)
}
