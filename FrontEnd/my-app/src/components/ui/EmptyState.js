// Shown when a list has nothing to display. `action` renders only if given.
export default function EmptyState({ icon = 'fa-regular fa-folder-open', title, children, action, className = '', titleAs: Title = 'h2' }) {
    return (
        <div className={`ga-empty ${className}`}>
            <div className="ga-empty__icon" aria-hidden="true">
                <i className={icon} />
            </div>
            <Title className="ga-empty__title">{title}</Title>
            {children && <p className="ga-empty__text">{children}</p>}
            {action && <div className="ga-empty__action">{action}</div>}
        </div>
    );
}
