import { Link } from 'react-router-dom';

// A single metric. Values always come from real data passed in by the page.
export default function StatCard({ label, value, icon, hint, tone = 'forest', to, className = '' }) {
    const body = (
        <>
            {icon && (
                <span className={`ga-stat__icon ga-stat__icon--${tone}`} aria-hidden="true">
                    <i className={icon} />
                </span>
            )}
            <span className="ga-stat__text">
                <span className="ga-stat__label">{label}</span>
                <span className="ga-stat__value">{value}</span>
                {hint && <span className="ga-stat__hint">{hint}</span>}
            </span>
        </>
    );
    return to ? (
        <Link to={to} className={`ga-stat ga-stat--link ${className}`}>
            {body}
        </Link>
    ) : (
        <div className={`ga-stat ${className}`}>{body}</div>
    );
}
