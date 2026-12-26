'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, MoreHorizontal, Search } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/field';
import { Skeleton } from '@/components/ui/skeleton';
import { messageOf } from '@/lib/api-client';
import { formatDate, initialsOf, plural } from '@/lib/format';
import { cn } from '@/lib/utils';

/** The Indian calendar day of a stored moment. */
export const dayOf = (iso: string) =>
  formatDate(new Date(Date.parse(iso) + 5.5 * 3600_000).toISOString().slice(0, 10));

/** Shows loading and failure; hands the data to `children` once it has arrived. */
export function Loaded<T>({
  query,
  title,
  children,
}: {
  query: UseQueryResult<T>;
  title: string;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) {
    return (
      <div className="bg-card rounded-lg border">
        <ErrorState title={title} onRetry={() => void query.refetch()}>
          {messageOf(query.error)}
        </ErrorState>
      </div>
    );
  }
  return (
    <div role="status" aria-label="Loading" className="grid gap-2">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-12" />
      ))}
    </div>
  );
}

export function SearchBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative min-w-0 flex-1 basis-64">
      <Search
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pl-9"
      />
    </div>
  );
}

export function StatusToggle({
  value,
  onChange,
}: {
  value: 'active' | 'archived';
  onChange: (value: 'active' | 'archived') => void;
}) {
  return (
    <div role="group" aria-label="Show" className="bg-card flex h-10 rounded-md border p-0.5">
      {(['active', 'archived'] as const).map((status) => (
        <button
          key={status}
          type="button"
          aria-pressed={value === status}
          onClick={() => onChange(status)}
          className={cn(
            'rounded-sm px-3 text-[13px] font-medium capitalize',
            value === status
              ? 'bg-foreground text-background'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {status}
        </button>
      ))}
    </div>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="text-muted-foreground flex items-center justify-between gap-3 border-t px-4 py-2 text-[13px]">
      <p aria-live="polite">
        {plural(total, 'record')} · page {page} of {pages}
      </p>
      <div className="flex gap-1">
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Next page"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </div>
  );
}

export function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label}>
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Initials({ name, large }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'bg-muted text-muted-foreground grid shrink-0 place-items-center rounded-full font-semibold',
        large ? 'size-12 text-base' : 'size-8 text-xs',
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

export function ArchivedBadge() {
  return (
    <span className="bg-warning-soft text-warning rounded-sm px-2 py-0.5 text-xs font-medium">
      Archived
    </span>
  );
}

export function ConfirmDialog({
  open,
  title,
  confirm,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent hideClose className="top-[25dvh] max-w-sm p-5">
        <DialogTitle className="font-semibold">{title}</DialogTitle>
        <DialogDescription className="text-muted-foreground mt-1 text-sm">
          {children}
        </DialogDescription>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            {confirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 justify-self-start text-sm"
    >
      <ChevronLeft aria-hidden className="size-4" />
      {children}
    </Link>
  );
}

export const tableClass = 'w-full text-left text-sm';
export const thClass = 'text-muted-foreground px-4 py-2 text-xs font-medium';
export const tdClass = 'px-4 py-2.5 align-middle';
