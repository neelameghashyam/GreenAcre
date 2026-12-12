// Plain surface card with optional header and footer.
export default function Card({ title, actions, footer, className = '', bodyClassName = '', children, as: Tag = 'section', titleAs: Title = 'h2' }) {
    return (
        <Tag className={`ga-card ${className}`}>
            {(title || actions) && (
                <header className="ga-card__header">
                    {title && <Title className="ga-card__title">{title}</Title>}
                    {actions && <div className="ga-card__actions">{actions}</div>}
                </header>
            )}
            <div className={`ga-card__body ${bodyClassName}`}>{children}</div>
            {footer && <footer className="ga-card__footer">{footer}</footer>}
        </Tag>
    );
}
