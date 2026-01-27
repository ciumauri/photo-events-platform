"use client"

import * as TabsPrimitive from "@radix-ui/react-tabs"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"

export const Tabs = TabsPrimitive.Root

export interface TabsListProps
	extends ComponentProps<typeof TabsPrimitive.List> {}

export function TabsList({ className, ...props }: TabsListProps) {
	return (
		<TabsPrimitive.List
			data-slot="tabs-list"
			className={twMerge(
				"inline-flex h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground",
				className
			)}
			{...props}
		/>
	)
}

export interface TabsTriggerProps
	extends ComponentProps<typeof TabsPrimitive.Trigger> {}

export function TabsTrigger({ className, ...props }: TabsTriggerProps) {
	return (
		<TabsPrimitive.Trigger
			data-slot="tabs-trigger"
			className={twMerge(
				"inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm",
				className
			)}
			{...props}
		/>
	)
}

export interface TabsContentProps
	extends ComponentProps<typeof TabsPrimitive.Content> {}

export function TabsContent({ className, ...props }: TabsContentProps) {
	return (
		<TabsPrimitive.Content
			data-slot="tabs-content"
			className={twMerge(
				"mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				className
			)}
			{...props}
		/>
	)
}
