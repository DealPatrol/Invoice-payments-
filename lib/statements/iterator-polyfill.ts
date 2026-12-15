/**
 * unpdf's PDF.js build reads Iterator.prototype.join while it loads.
 * Node 20, which the CI verify job uses, has no Iterator global. Node 22 does.
 */
const root = globalThis as typeof globalThis & {
  Iterator?: { prototype: { join?: (separator?: string) => string } };
};

if (typeof root.Iterator === 'undefined') {
  class IteratorPolyfill {
    join(separator = ','): string {
      return [...(this as unknown as Iterable<unknown>)].join(separator);
    }
  }
  root.Iterator = IteratorPolyfill;
}
