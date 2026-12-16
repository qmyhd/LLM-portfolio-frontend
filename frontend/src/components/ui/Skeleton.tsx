import { clsx } from 'clsx';

interface SkeletonProps {
  className?: string;
}

/*
 * Placeholders for content that is on its way. They stay invisible for 150 ms
 * (see `.skeleton` in globals.css), so fast answers never flash one. Give each
 * the exact size of what replaces it: nothing may move when the data lands.
 */

function Line({ className }: SkeletonProps) {
  return <span aria-hidden="true" className={clsx('skeleton block', className)} />;
}

function Circle({ className }: SkeletonProps) {
  return <span aria-hidden="true" className={clsx('skeleton block rounded-full', className)} />;
}

function Card({ className }: SkeletonProps) {
  return (
    <div className={clsx('card p-4 space-y-3', className)}>
      <Line className="h-4 w-32" />
      <Line className="h-3 w-full" />
      <Line className="h-3 w-3/4" />
    </div>
  );
}

function TableRow({ className, cols = 4 }: SkeletonProps & { cols?: number }) {
  return (
    <div className={clsx('flex items-center gap-4 py-3 px-4', className)}>
      {Array.from({ length: cols }).map((_, i) => (
        <Line key={i} className={clsx('h-4', i === 0 ? 'w-24' : i === cols - 1 ? 'w-16' : 'w-20 flex-1')} />
      ))}
    </div>
  );
}

function ListItem({ className }: SkeletonProps) {
  return (
    <div className={clsx('flex items-center gap-3 py-2', className)}>
      <Circle className="h-8 w-8 shrink-0" />
      <div className="flex-1 space-y-2">
        <Line className="h-3 w-32" />
        <Line className="h-3 w-20" />
      </div>
    </div>
  );
}

/** `rows` blocks of one fixed height, for lists and tables. */
function Rows({ rows = 5, height = 44, className }: SkeletonProps & { rows?: number; height?: number }) {
  return (
    <div className={className} role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} style={{ height }} className="flex items-center">
          <Line className="h-4 w-full" />
        </div>
      ))}
    </div>
  );
}

export const Skeleton = { Line, Circle, Card, TableRow, ListItem, Rows };
