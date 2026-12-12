import { Link } from 'react-router-dom';
import { contactDetails, socialLinks } from '../config/company';
import { Logo } from './ui';
import '../styles/layout/footer.css';

const COLUMNS = [
    {
        title: 'Explore',
        links: [
            { to: '/home', label: 'Properties' },
            { to: '/auctions', label: 'Auctions' },
            { to: '/articles', label: 'Articles' },
        ],
    },
    {
        title: 'Tools',
        links: [
            { to: '/area-converter', label: 'Area Converter' },
            { to: '/rent-receipt', label: 'Rent Receipt' },
        ],
    },
    {
        title: 'Company',
        links: [
            { to: '/about', label: 'About Us' },
            { to: '/faq', label: 'FAQ' },
            { to: '/terms', label: 'Terms And Conditions' },
            { to: '/about#photo-credits', label: 'Photo credits' },
        ],
    },
];

function Footer() {
    return (
        <footer className="ga-footer">
            <div className="ga-container">
                <div className={`ga-footer__grid${contactDetails.length ? ' has-contact' : ''}`}>
                    <div className="ga-footer__brand">
                        <Link to="/" className="ga-footer__logo" aria-label="GreenAcre home">
                            <Logo />
                        </Link>
                        <p className="ga-footer__tagline">Find Land. Grow Opportunities.</p>
                        <p className="ga-footer__about">
                            Green Acre is a marketplace for agricultural land, farms and agri-industrial plots: buy, sell, lease or bid with confidence.
                        </p>
                        {socialLinks.length > 0 && (
                            <ul className="ga-footer__social" aria-label="Social media">
                                {socialLinks.map((s) => (
                                    <li key={s.label}>
                                        <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                                            <i className={s.icon} aria-hidden="true" />
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {COLUMNS.map((col) => (
                        <nav key={col.title} className="ga-footer__col" aria-label={col.title}>
                            <h2 className="ga-footer__heading">{col.title}</h2>
                            <ul>
                                {col.links.map((l) => (
                                    <li key={l.to}>
                                        <Link to={l.to}>{l.label}</Link>
                                    </li>
                                ))}
                            </ul>
                        </nav>
                    ))}

                    {contactDetails.length > 0 && (
                        <div className="ga-footer__col">
                            <h2 className="ga-footer__heading">Contact Us</h2>
                            <ul>
                                {contactDetails.map((c) => (
                                    <li key={c.key}>
                                        {c.label && `${c.label}: `}
                                        {c.href ? <a href={c.href}>{c.value}</a> : c.value}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            </div>
            <div className="ga-footer__bottom">
                <div className="ga-container ga-footer__bottom-inner">
                    <p className="mb-0">© {new Date().getFullYear()} Green Acre. All rights reserved.</p>
                </div>
            </div>
        </footer>
    );
}

export default Footer;
