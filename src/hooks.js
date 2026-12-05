import { useEffect, useRef } from 'react';

/**
 * Focuses the screen's main heading when the screen mounts and scrolls to top.
 * Used for accessible screen-to-screen navigation without a router.
 */
export function useHeadingFocus() {
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.focus();
    window.scrollTo(0, 0);
  }, []);

  return ref;
}
