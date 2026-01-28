"use client"

import * as React from "react"
import { Check } from "lucide-react"
import { twMerge } from "tailwind-merge"

// Importante: usar <div>, não <button>, para evitar um <button> dentro de <button>
export interface CheckboxProps extends React.HTMLAttributes<HTMLDivElement> {
  checked?: boolean
}

export function Checkbox({ checked, className, ...props }: CheckboxProps) {
  return (
    <div
      role="checkbox"
      aria-checked={checked}
      data-checked={checked ? "true" : "false"}
      className={twMerge(
        "flex h-4 w-4 items-center justify-center rounded border border-input bg-background text-foreground transition-colors data-[checked=true]:bg-accent data-[checked=true]:text-accent-foreground",
        className,
      )}
      {...props}
    >
      {checked && <Check className="h-3 w-3" />}
    </div>
  )
}


