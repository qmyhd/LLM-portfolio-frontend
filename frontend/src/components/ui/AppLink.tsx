'use client';

import Link from 'next/link';
import { forwardRef, type ComponentProps } from 'react';
import { useNavigate } from '@/components/layout/PageTransition';

/**
 * next/link with the page cross-fade. Use it for every link inside the app.
 * Modified clicks (new tab), `target` and `scroll={false}` behave as usual.
 */
export const AppLink = forwardRef<HTMLAnchorElement, ComponentProps<typeof Link>>(function AppLink(
  { href, onClick, replace, target, scroll, ...rest },
  ref,
) {
  const navigate = useNavigate();
  return (
    <Link
      ref={ref}
      href={href}
      replace={replace}
      target={target}
      scroll={scroll}
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || typeof href !== 'string' || scroll === false) return;
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (target && target !== '_self')) return;
        e.preventDefault();
        navigate(href, { replace });
      }}
    />
  );
});
