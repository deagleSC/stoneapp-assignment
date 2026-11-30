import { type RefObject, useLayoutEffect, useState } from 'react';

/** The rendered size of an element in CSS pixels, kept up to date with a ResizeObserver. */
export function useElementSize<T extends Element>(ref: RefObject<T>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      setSize((s) => (s.width === rect.width && s.height === rect.height ? s : { width: rect.width, height: rect.height }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
