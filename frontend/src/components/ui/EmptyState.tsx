import type { ComponentType, SVGProps } from 'react';
import { clsx } from 'clsx';

interface EmptyStateProps {
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

/** Nothing to show, and why. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={clsx('flex flex-col items-center justify-center px-4 py-8 text-center', className)}>
      {Icon && <Icon className="mb-3 h-8 w-8 text-foreground-subtle" />}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-foreground-muted">{description}</p>}
      {action && (
        <button type="button" onClick={action.onClick} className="btn-secondary mt-4">
          {action.label}
        </button>
      )}
    </div>
  );
}
