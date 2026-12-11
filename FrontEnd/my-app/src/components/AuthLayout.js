import { Link } from 'react-router-dom';
import Logo from './Logo';
import loginBg from '../assets/art/auth-dawn.svg';
import registerBg from '../assets/art/auth-hills.svg';
import '../styles/pages/auth.css';

const POINTS = [
    { icon: 'fa-map-location-dot', text: 'Browse verified farm land, dairy and poultry listings across India' },
    { icon: 'fa-gavel', text: 'Bid in live land and equipment auctions' },
    { icon: 'fa-calculator', text: 'Free tools: area converter and rent receipts' },
];

// Split auth screen: photo + brand on the left (desktop), form on the right.
// On small screens the photo becomes a short header band.
export default function AuthLayout({ title, subtitle, image = 'login', children, footer }) {
    const photo = image === 'register' ? registerBg : loginBg;
    return (
        <div className="ga-auth">
            <aside className="ga-auth__aside" style={{ backgroundImage: `url(${photo})` }}>
                <div className="ga-auth__aside-inner">
                    <Link to="/" className="ga-auth__brand" aria-label="GreenAcre home">
                        <Logo tone="light" />
                    </Link>
                    <p className="ga-auth__headline">Find Land. Grow Opportunities.</p>
                    <ul className="ga-auth__points">
                        {POINTS.map((p) => (
                            <li key={p.icon}>
                                <i className={`fa-solid ${p.icon}`} aria-hidden="true" />
                                <span>{p.text}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </aside>
            <section className="ga-auth__main">
                <div className="ga-auth__card">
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
