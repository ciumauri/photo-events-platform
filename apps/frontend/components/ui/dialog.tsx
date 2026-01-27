"use client"

import * as React from "react"
import * as BaseDialog from "@base-ui/react/dialog"
import { X } from "lucide-react"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

const DialogPrimitive = BaseDialog.Dialog

export interface DialogRootProps {
	open?: boolean
	onOpenChange?: (open: boolean) => void
	children?: React.ReactNode
}

export function DialogRoot({ open, onOpenChange, children, ...props }: DialogRootProps) {
	return (
		<DialogPrimitive.Root open={open} onOpenChange={onOpenChange} {...props}>
			{children}
		</DialogPrimitive.Root>
	)
}

export function DialogTrigger({ className, ...props }: ComponentProps<typeof DialogPrimitive.Trigger>) {
	return (
		<DialogPrimitive.Trigger
			data-slot="dialog-trigger"
			className={typeof className === "function" ? className : twMerge("", className)}
			{...props}
		/>
	)
}

export function DialogClose({ className, ...props }: ComponentProps<typeof DialogPrimitive.Close>) {
	return (
		<DialogPrimitive.Close
			data-slot="dialog-close"
			className={typeof className === "function" ? className : twMerge("", className)}
			{...props}
		/>
	)
}

export function DialogBackdrop({ className, ...props }: ComponentProps<typeof DialogPrimitive.Backdrop>) {
	return (
		<DialogPrimitive.Backdrop
			data-slot="dialog-backdrop"
			className={
				typeof className === "function"
					? className
					: twMerge(
							"fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
							className
						)
			}
			{...props}
		/>
	)
}

export interface DialogContentProps extends ComponentProps<"div"> {
	showClose?: boolean
}

export function DialogContent({ className, children, showClose = true, ...props }: DialogContentProps) {
	return (
		<DialogPrimitive.Portal>
			<DialogBackdrop />
			<DialogPrimitive.Popup
				data-slot="dialog-content"
				className={twMerge(
					"fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-100 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
					className
				)}
				{...props}
			>
				{children}
				{showClose && (
					<DialogPrimitive.Close
						aria-label="Fechar"
						className="absolute right-4 top-4 z-50 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-accent/30 text-accent-foreground ring-offset-background transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none"
					>
						<X className="size-5" />
						<span className="sr-only">Fechar</span>
					</DialogPrimitive.Close>
				)}
			</DialogPrimitive.Popup>
		</DialogPrimitive.Portal>
	)
}

export function DialogHeader({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="dialog-header"
			className={twMerge("flex flex-col space-y-1.5 text-center sm:text-left", className)}
			{...props}
		/>
	)
}

export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="dialog-footer"
			className={twMerge(
				"flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
				className
			)}
			{...props}
		/>
	)
}

export function DialogTitle({ className, ...props }: ComponentProps<"h2">) {
	return (
		<DialogPrimitive.Title
			data-slot="dialog-title"
			className={twMerge("text-lg font-semibold leading-none tracking-tight", className)}
			{...props}
		/>
	)
}

export function DialogDescription({ className, ...props }: ComponentProps<"p">) {
	return (
		<DialogPrimitive.Description
			data-slot="dialog-description"
			className={twMerge("text-sm text-muted-foreground", className)}
			{...props}
		/>
	)
}

// Aliases para compatibilidade com código existente
export const Dialog = DialogRoot
export const DialogPortal = DialogPrimitive.Portal
export const DialogOverlay = DialogBackdrop
