/** A failure that belongs to the whole form, announced by screen readers. */
export function FormError({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="bg-destructive-soft text-destructive rounded-md px-3 py-2 text-sm">
      {children}
    </p>
  );
}
