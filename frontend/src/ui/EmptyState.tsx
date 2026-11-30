import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

interface EmptyStateProps {
  icon?: IconName;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  tone?: 'neutral' | 'danger';
}

export function EmptyState({ icon = 'layers', title, children, action, tone = 'neutral' }: EmptyStateProps) {
  return (
    <div className={`empty empty-${tone}`} role={tone === 'danger' ? 'alert' : undefined}>
      <div className="empty-icon"><Icon name={icon} size={20} /></div>
      <h3 className="empty-title">{title}</h3>
      {children && <p className="empty-text">{children}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}
