/** Invoice Jot mark (invoice and pen). Decorative when used beside the wordmark. */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/icon.svg" alt="" width={size} height={size} aria-hidden className={className} />
  );
}
