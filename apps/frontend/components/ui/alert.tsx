import { tv, type VariantProps } from "tailwind-variants"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export const alertVariants = tv({
	base: [
		"relative w-full rounded-2xl border p-4",
		"[&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px]",
		"[&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-foreground",
	],
	variants: {
		variant: {
			default: "bg-background text-foreground",
			destructive:
				"border-destructive/50 text-destructive dark:border-destructive [&>svg]:text-destructive",
		},
	},
	defaultVariants: {
		variant: "default",
	},
})

export interface AlertProps extends ComponentProps<"div">, VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
	return (
		<div
			data-slot="alert"
			role="alert"
			className={twMerge(alertVariants({ variant }), className)}
			{...props}
		/>
	)
}

export function AlertTitle({ className, ...props }: ComponentProps<"h5">) {
	return (
		<h5
			data-slot="alert-title"
			className={twMerge("mb-1 font-medium leading-none tracking-tight", className)}
			{...props}
		/>
	)
}

export function AlertDescription({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-description"
			className={twMerge("text-sm [&_p]:leading-relaxed", className)}
			{...props}
		/>
	)
}
