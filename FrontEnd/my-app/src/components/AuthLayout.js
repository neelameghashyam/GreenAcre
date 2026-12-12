import loginBg from '../bgImgs/LoginBg.jpg';
import '../styles/pages/auth.css';

// Auth screens: a field photo beside the form. On small screens the photo becomes a short band above it.
export default function AuthLayout({ title, subtitle, children, footer }) {
    return (
        <div className="ga-auth">
            <aside className="ga-auth__aside" style={{ backgroundImage: `url(${loginBg})` }}>
                <div className="ga-auth__aside-inner">
                    <p className="ga-auth__headline">Find Land. Grow Opportunities.</p>
                    <p className="ga-auth__lead">Farm land, dairy and poultry farms and agri-industrial plots across India, with auctions for land, machinery and livestock.</p>
                </div>
            </aside>
            <section className="ga-auth__main">
                <div className="ga-auth__form">
                    <h1 className="ga-auth__title">{title}</h1>
                    {subtitle && <p className="ga-auth__subtitle">{subtitle}</p>}
                    {children}
                    {footer && <div className="ga-auth__footer">{footer}</div>}
                </div>
            </section>
        </div>
    );
}

// Moves focus to the first field flagged invalid after a failed submit.
export function focusFirstInvalid(form) {
    if (!form) return;
    window.requestAnimationFrame(() => {
        const el = form.querySelector('[aria-invalid="true"], .is-invalid');
        if (el) el.focus();
    });
}
