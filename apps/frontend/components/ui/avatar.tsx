"use client"

import * as AvatarPrimitive from "@radix-ui/react-avatar"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export interface AvatarProps
	extends ComponentProps<typeof AvatarPrimitive.Root> {}

export function Avatar({ className, ...props }: AvatarProps) {
	return (
		<AvatarPrimitive.Root
			data-slot="avatar"
			className={twMerge(
				"relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full",
				className
			)}
			{...props}
		/>
	)
}

export function AvatarImage({ className, ...props }: ComponentProps<typeof AvatarPrimitive.Image>) {
	return (
		<AvatarPrimitive.Image
			data-slot="avatar-image"
			className={twMerge("aspect-square h-full w-full", className)}
			{...props}
		/>
	)
}

export function AvatarFallback({ className, ...props }: ComponentProps<typeof AvatarPrimitive.Fallback>) {
	return (
		<AvatarPrimitive.Fallback
			data-slot="avatar-fallback"
			className={twMerge(
				"flex h-full w-full items-center justify-center rounded-full bg-muted",
				className
			)}
			{...props}
		/>
	)
}
