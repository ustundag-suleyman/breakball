import { APP_VERSION } from '@breakball/shared';
import { BrandBallIcon } from './Icons.tsx';

interface BrandMarkProps {
  compact?: boolean;
  onClick?: () => void;
}

export function BrandMark({ compact = false, onClick }: BrandMarkProps) {
  const content = (
    <>
      <span className={`brand-mark${compact ? ' brand-mark-compact' : ''}`}>
        <BrandBallIcon size={compact ? 14 : 18} />
      </span>
      <span className={`brand-wordmark${compact ? ' brand-wordmark-compact' : ''}`}>
        breakball
        <span className="brand-dot" aria-hidden="true" />
      </span>
      <span className="brand-version-badge" aria-label={`Sürüm ${APP_VERSION}`}>
        {APP_VERSION}
      </span>
    </>
  );

  if (onClick) {
    return (
      <a
        href="/"
        className={`brand-link${compact ? ' brand-link-compact' : ''}`}
        onClick={(e) => {
          e.preventDefault();
          onClick();
        }}
      >
        {content}
      </a>
    );
  }

  return <div className={`brand-link${compact ? ' brand-link-compact' : ''}`}>{content}</div>;
}
