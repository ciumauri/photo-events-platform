import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export interface TableProps extends ComponentProps<"table"> {}

export function Table({ className, ...props }: TableProps) {
	return (
		<div className="relative w-full overflow-auto">
			<table
				data-slot="table"
				className={twMerge("w-full caption-bottom text-sm", className)}
				{...props}
			/>
		</div>
	)
}

export function TableHeader({ className, ...props }: ComponentProps<"thead">) {
	return (
		<thead
			data-slot="table-header"
			className={twMerge("[&_tr]:border-b", className)}
			{...props}
		/>
	)
}

export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
	return (
		<tbody
			data-slot="table-body"
			className={twMerge("[&_tr:last-child]:border-0", className)}
			{...props}
		/>
	)
}

export function TableFooter({ className, ...props }: ComponentProps<"tfoot">) {
	return (
		<tfoot
			data-slot="table-footer"
			className={twMerge(
				"border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
				className
			)}
			{...props}
		/>
	)
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
	return (
		<tr
			data-slot="table-row"
			className={twMerge(
				"border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted",
				className
			)}
			{...props}
		/>
	)
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
	return (
		<th
			data-slot="table-head"
			className={twMerge(
				"h-12 px-4 text-left align-middle font-medium text-muted-foreground [&:has([role=checkbox])]:pr-0",
				className
			)}
			{...props}
		/>
	)
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
	return (
		<td
			data-slot="table-cell"
			className={twMerge("p-4 align-middle [&:has([role=checkbox])]:pr-0", className)}
			{...props}
		/>
	)
}

export function TableCaption({ className, ...props }: ComponentProps<"caption">) {
	return (
		<caption
			data-slot="table-caption"
			className={twMerge("mt-4 text-sm text-muted-foreground", className)}
			{...props}
		/>
	)
}
