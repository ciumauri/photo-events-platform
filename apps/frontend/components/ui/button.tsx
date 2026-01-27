import { tv, type VariantProps } from 'tailwind-variants'
import { twMerge } from 'tailwind-merge'
import type { ComponentProps } from 'react'
import * as React from 'react'

export const buttonVariants = tv({
	base: [
		'inline-flex cursor-pointer items-center justify-center font-medium rounded-lg border transition-colors',
		'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
		'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
		'[&_svg]:pointer-events-none [&_svg]:shrink-0',
	],
	variants: {
		variant: {
			default: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
			primary: 'border-primary bg-primary text-primary-foreground hover:bg-primary/90',
			secondary: 'border-border bg-secondary text-secondary-foreground hover:bg-secondary/80',
			ghost: 'border-transparent bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted',
			destructive: 'border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90',
			outline: 'border-input bg-background hover:bg-accent hover:text-accent-foreground',
			link: 'border-transparent bg-transparent text-primary underline-offset-4 hover:underline',
		},
		size: {
			sm: 'h-9 px-3 gap-1.5 text-sm rounded-md [&_svg]:size-3.5',
			md: 'h-10 px-4 py-2 gap-2 text-sm [&_svg]:size-4',
			lg: 'h-11 px-8 gap-2.5 text-base rounded-md [&_svg]:size-4',
			icon: 'h-10 w-10 [&_svg]:size-4',
		},
	},
	defaultVariants: { variant: 'default', size: 'md' },
})

export interface ButtonProps
	extends ComponentProps<'button'>,
		VariantProps<typeof buttonVariants> {
	asChild?: boolean
}

export function Button({ className, variant, size, disabled, asChild, children, ...props }: ButtonProps) {
	if (asChild && children && typeof children === 'object' && 'props' in children) {
		// Para compatibilidade com Slot do Radix
		const Child = children as React.ReactElement
		const childProps = Child.props as { className?: string }
		return React.cloneElement(Child, {
			...props,
			className: twMerge(buttonVariants({ variant, size }), className, childProps?.className),
			'data-slot': 'button',
			'data-disabled': disabled ? '' : undefined,
		} as any)
	}

	return (
		<button
			type="button"
			data-slot="button"
			data-disabled={disabled ? '' : undefined}
			className={twMerge(buttonVariants({ variant, size }), className)}
			disabled={disabled}
			{...props}
		>
			{children}
		</button>
	)
}
