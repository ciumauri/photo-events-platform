"use client"

import * as React from "react"
import { Check } from "lucide-react"
import { twMerge } from "tailwind-merge"

// Importante: usar <div>, não <button>, para evitar um <button> dentro de <button>
export interface CheckboxProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "onChange"> {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

export function Checkbox({ checked, onCheckedChange, className, onClick, ...props }: CheckboxProps) {
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (onCheckedChange) {
      onCheckedChange(!checked)
    }
    if (onClick) {
      onClick(e)
    }
  }

  return (
    <div
      role="checkbox"
      aria-checked={checked}
      data-checked={checked ? "true" : "false"}
      className={twMerge(
        "flex h-4 w-4 items-center justify-center rounded border border-input bg-background text-foreground transition-colors cursor-pointer data-[checked=true]:bg-accent data-[checked=true]:text-accent-foreground",
        className,
      )}
      onClick={handleClick}
      {...props}
    >
      {checked && <Check className="h-3 w-3" />}
    </div>
  )
}


