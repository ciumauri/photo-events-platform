'use client';

import * as SelectBase from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import type { ComponentProps } from 'react';

export interface SelectProps extends ComponentProps<typeof SelectBase.Select.Root> {}

export function Select({ ...props }: SelectProps) {
  return <SelectBase.Select.Root {...props} />;
}

export function SelectGroup({
  className,
  ...props
}: ComponentProps<typeof SelectBase.Select.Group>) {
  return (
    <SelectBase.Select.Group
      data-slot="select-group"
      className={typeof className === 'function' ? className : twMerge(className)}
      {...props}
    />
  );
}

export function SelectValue({
  className,
  ...props
}: ComponentProps<typeof SelectBase.Select.Value>) {
  return (
    <SelectBase.Select.Value
      data-slot="select-value"
      className={
        typeof className === 'function'
          ? className
          : twMerge('data-placeholder:opacity-60', className)
      }
      {...props}
    />
  );
}

export function SelectTrigger({
  className,
  children,
  ...props
}: ComponentProps<typeof SelectBase.Select.Trigger>) {
  return (
    <SelectBase.Select.Trigger
      data-slot="select-trigger"
      className={
        typeof className === 'function'
          ? className
          : twMerge(
              'flex h-10 min-w-40 items-center justify-between gap-3 rounded-xl border border-input bg-background px-3.5 pr-3 text-base text-foreground select-none hover:bg-brand/15 focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring data-popup-open:bg-brand/15 disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1',
              className
            )
      }
      {...props}
    >
      {children}
      <SelectBase.Select.Icon className="flex">
        <ChevronDown className="size-4 opacity-50" />
      </SelectBase.Select.Icon>
    </SelectBase.Select.Trigger>
  );
}

export function SelectIcon({ className, ...props }: ComponentProps<typeof SelectBase.Select.Icon>) {
  return (
    <SelectBase.Select.Icon
      data-slot="select-icon"
      className={typeof className === 'function' ? className : twMerge(className)}
      {...props}
    />
  );
}

export function SelectPortal({
  className,
  ...props
}: ComponentProps<typeof SelectBase.Select.Portal>) {
  return (
    <SelectBase.Select.Portal
      data-slot="select-portal"
      className={typeof className === 'function' ? className : twMerge(className)}
      {...props}
    />
  );
}

export interface SelectPositionerProps extends ComponentProps<
  typeof SelectBase.Select.Positioner
> {}

export function SelectPositioner({ className, ...props }: SelectPositionerProps) {
  return (
    <SelectBase.Select.Positioner
      data-slot="select-positioner"
      className={
        typeof className === 'function' ? className : twMerge('outline-none z-50', className)
      }
      {...props}
    />
  );
}

export interface SelectPopupProps extends ComponentProps<typeof SelectBase.Select.Popup> {}

export function SelectPopup({ className, ...props }: SelectPopupProps) {
  return (
    <SelectBase.Select.Popup
      data-slot="select-popup"
      className={
        typeof className === 'function'
          ? className
          : twMerge(
              'relative z-50 min-w-32 overflow-y-auto overflow-x-hidden rounded-xl border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
              className
            )
      }
      {...props}
    />
  );
}

export function SelectScrollUpArrow({
  className,
  ...props
}: ComponentProps<typeof SelectBase.Select.ScrollUpArrow>) {
  return (
    <SelectBase.Select.ScrollUpArrow
      data-slot="select-scroll-up-arrow"
      className={
        typeof className === 'function'
          ? className
          : twMerge('flex cursor-default items-center justify-center py-1', className)
      }
      {...props}
    />
  );
}

export function SelectScrollDownArrow({
  className,
  ...props
}: ComponentProps<typeof SelectBase.Select.ScrollDownArrow>) {
  return (
    <SelectBase.Select.ScrollDownArrow
      data-slot="select-scroll-down-arrow"
      className={
        typeof className === 'function'
          ? className
          : twMerge('flex cursor-default items-center justify-center py-1', className)
      }
      {...props}
    />
  );
}

export function SelectList({ className, ...props }: ComponentProps<typeof SelectBase.Select.List>) {
  return (
    <SelectBase.Select.List
      data-slot="select-list"
      className={typeof className === 'function' ? className : twMerge('p-1', className)}
      {...props}
    />
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: ComponentProps<typeof SelectBase.Select.Item>) {
  return (
    <SelectBase.Select.Item
      data-slot="select-item"
      className={
        typeof className === 'function'
          ? className
          : twMerge(
              'grid cursor-default grid-cols-[0.75rem_1fr] items-center gap-2 py-2 pr-4 pl-2.5 text-sm leading-4 outline-none select-none group-data-[side=none]:pr-12 group-data-[side=none]:text-base group-data-[side=none]:leading-4 data-highlighted:relative data-highlighted:z-0 data-highlighted:text-brand data-highlighted:before:absolute data-highlighted:before:inset-x-1 data-highlighted:before:inset-y-0 data-highlighted:before:z-[-1] data-highlighted:before:rounded-sm data-highlighted:before:bg-brand/15 pointer-coarse:py-2.5 pointer-coarse:text-[0.925rem] data-disabled:pointer-events-none data-disabled:opacity-50',
              className
            )
      }
      {...props}
    >
      <SelectBase.Select.ItemIndicator className="col-start-1">
        <Check className="size-3" />
      </SelectBase.Select.ItemIndicator>
      <SelectBase.Select.ItemText className="col-start-2">{children}</SelectBase.Select.ItemText>
    </SelectBase.Select.Item>
  );
}

export function SelectItemIndicator({
  className,
  ...props
}: ComponentProps<typeof SelectBase.Select.ItemIndicator>) {
  return (
    <SelectBase.Select.ItemIndicator
      data-slot="select-item-indicator"
      className={typeof className === 'function' ? className : twMerge(className)}
      {...props}
    />
  );
}

export function SelectItemText({
  className,
  ...props
}: ComponentProps<typeof SelectBase.Select.ItemText>) {
  return (
    <SelectBase.Select.ItemText
      data-slot="select-item-text"
      className={typeof className === 'function' ? className : twMerge(className)}
      {...props}
    />
  );
}

export function SelectSeparator({
  className,
  ...props
}: ComponentProps<typeof SelectBase.Select.Separator>) {
  return (
    <SelectBase.Select.Separator
      data-slot="select-separator"
      className={
        typeof className === 'function' ? className : twMerge('-mx-1 my-1 h-px bg-muted', className)
      }
      {...props}
    />
  );
}

// Compatibilidade com código existente
export interface SelectContentProps extends ComponentProps<typeof SelectBase.Select.Popup> {
  position?: 'popper' | 'item-aligned';
}

export function SelectContent({
  className,
  children,
  position = 'popper',
  ...props
}: SelectContentProps) {
  const popupClassName =
    typeof className === 'function'
      ? className
      : twMerge(
          'group min-w-[var(--anchor-width)] origin-[var(--transform-origin)] bg-clip-padding rounded-xl bg-popover text-popover-foreground shadow-lg outline outline-1 outline-border transition-[transform,scale,opacity] data-[ending-style]:scale-90 data-[ending-style]:opacity-0 data-[side=none]:min-w-[calc(var(--anchor-width)+1rem)] data-[side=none]:data-[ending-style]:transition-none data-[starting-style]:scale-90 data-[starting-style]:opacity-0 data-[side=none]:data-[starting-style]:scale-100 data-[side=none]:data-[starting-style]:opacity-100 data-[side=none]:data-[starting-style]:transition-none',
          position === 'popper' &&
            'data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1',
          className
        );

  return (
    <SelectBase.Select.Portal>
      <SelectBase.Select.Positioner
        data-slot="select-content"
        className="outline-none select-none z-50"
        sideOffset={8}
      >
        <SelectBase.Select.Popup data-slot="select-popup" className={popupClassName} {...props}>
          <SelectBase.Select.ScrollUpArrow className="top-0 z-1 flex h-4 w-full cursor-default items-center justify-center rounded-md bg-popover text-center text-xs before:absolute data-[side=none]:before:-top-full before:left-0 before:h-full before:w-full before:content-['']" />
          <SelectBase.Select.List
            data-slot="select-list"
            className="relative py-1 scroll-py-6 overflow-y-auto max-h-(--available-height)"
          >
            {children}
          </SelectBase.Select.List>
          <SelectBase.Select.ScrollDownArrow className="bottom-0 z-1 flex h-4 w-full cursor-default items-center justify-center rounded-md bg-popover text-center text-xs before:absolute before:left-0 before:h-full before:w-full before:content-[''] data-[side=none]:before:-bottom-full" />
        </SelectBase.Select.Popup>
      </SelectBase.Select.Positioner>
    </SelectBase.Select.Portal>
  );
}

// Aliases para compatibilidade
export const SelectScrollUpButton = SelectScrollUpArrow;
export const SelectScrollDownButton = SelectScrollDownArrow;
