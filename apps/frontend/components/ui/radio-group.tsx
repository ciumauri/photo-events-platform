"use client"

import { RadioGroup as RadioGroupBase } from "@base-ui/react/radio-group"
import { Radio } from "@base-ui/react/radio"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"
import { useRef, useEffect } from "react"

export interface RadioGroupProps extends ComponentProps<typeof RadioGroupBase> {}

export function RadioGroup({ className, ...props }: RadioGroupProps) {
	return (
		<RadioGroupBase
			data-slot="radio-group"
			className={typeof className === "function" ? className : twMerge(className)}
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

	const baseClasses = "flex size-5 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[checked]:bg-primary data-[unchecked]:border data-[unchecked]:border-input"
	
	const resolvedClassName = typeof className === "function" 
		? className({} as any) 
		: className

	return (
		<Radio.Root
			data-slot="radio-group-item"
			value={value}
			inputRef={inputRef}
			className={typeof className === "function" 
				? className 
				: twMerge(baseClasses, resolvedClassName)}
			{...props}
		>
			<Radio.Indicator
				data-slot="radio-group-indicator"
				className="flex before:size-2 before:rounded-full before:bg-primary-foreground data-unchecked:hidden"
			/>
		</Radio.Root>
	)
}
