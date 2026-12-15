import { useEffect, useState } from 'react';

/**
 * 5.0 speed: long lists draw the first rows straight away and add the rest in small batches right after the
 * screen has finished opening, so opening Team, Invoices or Stock never stalls on a big company.
 */
export function useGrow<T>(list: T[], first = 24, step = 48): T[] {
  const [n, setN] = useState(first);
  useEffect(() => {
    if (n >= list.length) return;
    // First batch waits for the opening slide to finish (~300 ms), the rest follow one per frame.
    let raf = 0;
    const tm = setTimeout(() => { raf = requestAnimationFrame(() => setN((x) => Math.min(list.length, x + step))); }, n === first ? 320 : 0);
    return () => { clearTimeout(tm); cancelAnimationFrame(raf); };
  }, [n, list.length, step, first]);
  return n >= list.length ? list : list.slice(0, n);
}
