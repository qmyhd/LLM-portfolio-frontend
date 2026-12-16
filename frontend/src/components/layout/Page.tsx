import { clsx } from 'clsx';
import type { ReactNode } from 'react';

const WIDTH = { wide: 'max-w-[1180px]', read: 'max-w-4xl', narrow: 'max-w-2xl', full: '' };

interface PageProps {
  children: ReactNode;
  /** wide: data pages. read: one column of text. narrow: forms. full: edge to edge, brings its own gutters. */
  width?: keyof typeof WIDTH;
  className?: string;
}

/** A page's content column. The document itself scrolls; do not add an inner scroller. */
export function Page({ children, width = 'wide', className }: PageProps) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className={clsx(
        'mx-auto w-full pb-[calc(var(--tabbar-h)+32px)] outline-none md:pb-14',
        width !== 'full' && 'px-4 pt-6 md:px-5 md:pt-8',
        WIDTH[width],
        className,
      )}
    >
      {children}
    </main>
  );
}

/** Page title on the open background: one plain sentence, or a name. */
export function PageHeader({ title, lead, action }: { title: ReactNode; lead?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-[26em]">
        <h1 className="headline">{title}</h1>
        {lead && <p className="mt-1.5 text-[15px] text-foreground-muted">{lead}</p>}
      </div>
      {action}
    </div>
  );
}
