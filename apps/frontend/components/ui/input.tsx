import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export interface InputProps extends ComponentProps<"input"> {}

export function Input({ className, type, ...props }: InputProps) {
	return (
		<input
			type={type}
			data-slot="input"
			className={twMerge(
				/* `display:flex` em <input> faz WebKit recente (Safari 17+) renderizar mal o controlo */
				"box-border block h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base text-foreground ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
				className
			)}
			{...props}
		/>
	)
}
