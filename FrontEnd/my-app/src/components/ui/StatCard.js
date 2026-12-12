import { Link } from 'react-router-dom';

// A single figure in a .ga-stats strip. Values always come from real data passed in by the page.
// attention: the figure is work waiting for someone.
export default function StatCard({ label, value, hint, attention = false, to, className = '' }) {
    const body = (
        <>
            <span className="ga-stat__label">{label}</span>
            <span className={`ga-stat__value ${attention ? 'ga-stat__value--attention' : ''}`}>{value}</span>
            {hint && <span className="ga-stat__hint">{hint}</span>}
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
