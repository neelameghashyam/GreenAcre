import Button from './Button';

// Shown when loading fails. Retry only renders when the caller can actually retry.
export default function ErrorState({ title = 'Something went wrong', children, onRetry, action, className = '', titleAs: Title = 'h2' }) {
    return (
        <div className={`ga-empty ga-empty--error ${className}`} role="alert">
            <div className="ga-empty__icon" aria-hidden="true">
                <i className="fa-solid fa-triangle-exclamation" />
            </div>
            <Title className="ga-empty__title">{title}</Title>
            <p className="ga-empty__text">{children || 'Please check your connection and try again.'}</p>
            {(onRetry || action) && (
                <div className="ga-empty__action d-flex gap-2 justify-content-center flex-wrap">
                    {onRetry && (
                        <Button variant="primary" icon="fa-solid fa-rotate-right" onClick={onRetry}>
                            Try again
                        </Button>
                    )}
                    {action}
                </div>
            )}
        </div>
    );
}
