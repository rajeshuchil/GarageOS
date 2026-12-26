'use client';

import { X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import { useRef, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// Radix handles focus trapping, Escape to close and returning focus to the trigger.
export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;
export const DialogTitle = Primitive.Title;
export const DialogDescription = Primitive.Description;

const overlay =
  'fixed inset-0 z-50 bg-black/45 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0';

const SIDES = {
  center:
    'top-[6dvh] left-1/2 max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 rounded-lg border data-[state=open]:zoom-in-98 data-[state=open]:fade-in-0',
  right:
    'inset-y-0 right-0 w-full max-w-md border-l data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right',
  left: 'inset-y-0 left-0 w-72 max-w-[85vw] data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left',
};

export function DialogContent({
  className,
  children,
  side = 'center',
  hideClose = false,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: ComponentProps<typeof Primitive.Content> & { side?: keyof typeof SIDES; hideClose?: boolean }) {
  // Radix gives focus back only to a <DialogTrigger>. Most of our dialogs are opened from
  // code (a table row, Ctrl+K), so remember what had focus and return there on close.
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Primitive.Portal>
      <Primitive.Overlay className={overlay} />
      <Primitive.Content
        className={cn(
          'bg-popover text-popover-foreground shadow-popover data-[state=open]:animate-in data-[state=closed]:animate-out fixed z-50 flex flex-col overflow-hidden duration-200',
          SIDES[side],
          className,
        )}
        onOpenAutoFocus={(event) => {
          opener.current = document.activeElement as HTMLElement | null;
          onOpenAutoFocus?.(event);
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          if (opener.current?.isConnected) {
            event.preventDefault();
            opener.current.focus();
          }
        }}
        {...props}
      >
        {children}
        {!hideClose && (
          <Primitive.Close
            aria-label="Close"
            className="text-muted-foreground hover:bg-accent hover:text-foreground absolute top-3 right-3 grid size-9 place-items-center rounded-md"
          >
            <X aria-hidden className="size-4" />
          </Primitive.Close>
        )}
      </Primitive.Content>
    </Primitive.Portal>
  );
}
