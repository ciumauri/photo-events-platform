"use client"

import * as SelectBase from "@base-ui/react/select"
import { Check, ChevronDown, ChevronUp } from "lucide-react"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export interface SelectProps extends ComponentProps<typeof SelectBase.Root> {}

export function Select({ ...props }: SelectProps) {
	return <SelectBase.Root {...props} />
}

export function SelectGroup({ className, ...props }: ComponentProps<typeof SelectBase.Group>) {
	return (
		<SelectBase.Group
			data-slot="select-group"
			className={twMerge(className)}
			{...props}
		/>
	)
}

export function SelectValue({ className, ...props }: ComponentProps<typeof SelectBase.Value>) {
	return (
		<SelectBase.Value
			data-slot="select-value"
			className={twMerge(className)}
			{...props}
		/>
	)
}

export function SelectTrigger({
	className,
	children,
	...props
}: ComponentProps<typeof SelectBase.Trigger>) {
	return (
		<SelectBase.Trigger
			data-slot="select-trigger"
			className={twMerge(
				"flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background data-[placeholder]:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
				className
			)}
			{...props}
		>
			{children}
			<SelectBase.Icon asChild>
				<ChevronDown className="size-4 opacity-50" />
			</SelectBase.Icon>
		</SelectBase.Trigger>
	)
}

export function SelectScrollUpButton({
	className,
	...props
}: ComponentProps<typeof SelectBase.ScrollUpButton>) {
	return (
		<SelectBase.ScrollUpButton
			data-slot="select-scroll-up"
			aria-label="Rolar para cima"
			className={twMerge("flex cursor-default items-center justify-center py-1", className)}
			{...props}
		>
			<ChevronUp className="size-4" />
		</SelectBase.ScrollUpButton>
	)
}

export function SelectScrollDownButton({
	className,
	...props
}: ComponentProps<typeof SelectBase.ScrollDownButton>) {
	return (
		<SelectBase.ScrollDownButton
			data-slot="select-scroll-down"
			aria-label="Rolar para baixo"
			className={twMerge("flex cursor-default items-center justify-center py-1", className)}
			{...props}
		>
			<ChevronDown className="size-4" />
		</SelectBase.ScrollDownButton>
	)
}

export interface SelectContentProps extends ComponentProps<typeof SelectBase.Popup> {
	position?: "popper" | "item-aligned"
}

export function SelectContent({
	className,
	children,
	position = "popper",
	...props
}: SelectContentProps) {
	return (
		<SelectBase.Portal>
			<SelectBase.Popup
				data-slot="select-content"
				className={twMerge(
					"relative z-50 min-w-[8rem] overflow-y-auto overflow-x-hidden rounded-md border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
					position === "popper" &&
						"data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
					className
				)}
				{...props}
			>
				<SelectScrollUpButton />
				<SelectBase.Listbox
					data-slot="select-listbox"
					className={twMerge("p-1", position === "popper" && "min-w-[var(--trigger-width)]")}
				>
					{children}
				</SelectBase.Listbox>
				<SelectScrollDownButton />
			</SelectBase.Popup>
		</SelectBase.Portal>
	)
}

export function SelectLabel({ className, ...props }: ComponentProps<typeof SelectBase.Label>) {
	return (
		<SelectBase.Label
			data-slot="select-label"
			className={twMerge("py-1.5 pl-8 pr-2 text-sm font-semibold", className)}
			{...props}
		/>
	)
}

export function SelectItem({
	className,
	children,
	...props
}: ComponentProps<typeof SelectBase.Option>) {
	return (
		<SelectBase.Option
			data-slot="select-item"
			className={twMerge(
				"relative flex w-full cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
				className
			)}
			{...props}
		>
			<span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
				<SelectBase.OptionIndicator>
					<Check className="size-4" />
				</SelectBase.OptionIndicator>
			</span>
			{children}
		</SelectBase.Option>
	)
}

export function SelectSeparator({ className, ...props }: ComponentProps<typeof SelectBase.Separator>) {
	return (
		<SelectBase.Separator
			data-slot="select-separator"
			className={twMerge("-mx-1 my-1 h-px bg-muted", className)}
			{...props}
		/>
	)
}
