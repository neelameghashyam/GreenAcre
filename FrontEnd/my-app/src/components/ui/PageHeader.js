import { Link } from 'react-router-dom';

// Page title block: optional breadcrumb, eyebrow, subtitle and right-hand actions.
export default function PageHeader({ eyebrow, title, subtitle, actions, breadcrumb, className = '', children }) {
    return (
        <header className={`ga-page-header ${className}`}>
            {breadcrumb && breadcrumb.length > 0 && (
                <nav aria-label="Breadcrumb">
                    <ol className="ga-breadcrumb">
                        {breadcrumb.map((b, i) => (
                            <li key={`${b.label}-${i}`}>
                                {b.to && i < breadcrumb.length - 1 ? <Link to={b.to}>{b.label}</Link> : <span aria-current="page">{b.label}</span>}
                            </li>
                        ))}
                    </ol>
                </nav>
            )}
            <div className="ga-page-header__row">
                <div className="ga-page-header__text">
                    {eyebrow && <span className="eyebrow">{eyebrow}</span>}
                    <h1 className="ga-page-header__title">{title}</h1>
                    {subtitle && <p className="ga-page-header__subtitle">{subtitle}</p>}
                </div>
                {actions && <div className="ga-page-header__actions">{actions}</div>}
            </div>
            {children}
        </header>
    );
}
