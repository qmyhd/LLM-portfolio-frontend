import { clsx } from 'clsx';

interface LoadErrorProps {
  /** What is missing, in plain words: "the movers". */
  what: string;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}

/** A failed section: says what did not load and offers another go. The rest of the page carries on. */
export function LoadError({ what, onRetry, retrying, className }: LoadErrorProps) {
  return (
    <div role="alert" className={clsx('flex flex-col items-center justify-center gap-2 px-4 py-8 text-center text-sm text-foreground-muted', className)}>
      <p>Couldn&apos;t load {what}.</p>
      {onRetry && (
        <button type="button" onClick={onRetry} disabled={retrying} className="btn-secondary">
          {retrying ? 'Trying again' : 'Try again'}
        </button>
      )}
    </div>
  );
}
