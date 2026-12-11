import { Link } from 'react-router-dom';

// Bootstrap button with brand variants and a loading state.
// Pass `to` to render a router Link. Children are rendered as-is, so the
// accessible name stays exactly what the caller wrote.
export default function Button({
    variant = 'primary',
    size,
    loading = false,
    block = false,
    to,
    className = '',
    children,
    disabled,
    icon,
    type = 'button',
    ...rest
}) {
    const classes = ['btn', `btn-${variant}`, size && `btn-${size}`, block && 'w-100', 'ga-btn', className]
        .filter(Boolean)
        .join(' ');
    const content = (
        <>
            {loading && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            {!loading && icon && <i className={`${icon} me-2`} aria-hidden="true" />}
            {children}
        </>
    );
    if (to) {
        return (
            <Link to={to} className={classes} {...rest}>
                {content}
            </Link>
        );
    }
    return (
        <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
            {content}
        </button>
    );
}
