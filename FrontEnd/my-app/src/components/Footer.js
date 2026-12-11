import { Link } from 'react-router-dom';
import logo from '../bgImgs/Green_Acre.png';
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
        ],
    },
];

const SOCIAL = [
    { href: 'https://facebook.com', label: 'Facebook', icon: 'fa-brands fa-facebook-f' },
    { href: 'https://twitter.com', label: 'Twitter', icon: 'fa-brands fa-x-twitter' },
    { href: 'https://instagram.com', label: 'Instagram', icon: 'fa-brands fa-instagram' },
];

function Footer() {
    return (
        <footer className="ga-footer">
            <div className="ga-container">
                <div className="ga-footer__grid">
                    <div className="ga-footer__brand">
                        <Link to="/" className="ga-footer__logo" aria-label="GreenAcre home">
                            <img src={logo} alt="" />
                        </Link>
                        <p className="ga-footer__tagline">Find Land. Grow Opportunities.</p>
                        <p className="ga-footer__about">
                            Green Acre is a marketplace for agricultural land, farms and agri-industrial plots: buy, sell, lease or bid with confidence.
                        </p>
                        <ul className="ga-footer__social" aria-label="Social media">
                            {SOCIAL.map((s) => (
                                <li key={s.label}>
                                    <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                                        <i className={s.icon} aria-hidden="true" />
                                    </a>
                                </li>
                            ))}
                        </ul>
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

                    <div className="ga-footer__col">
                        <h2 className="ga-footer__heading">Contact Us</h2>
                        <ul className="ga-footer__contact">
                            <li>
                                <i className="fa-solid fa-phone" aria-hidden="true" />
                                <span>
                                    Toll free: <a href="tel:18999999999">1899 99 99999</a>
                                </span>
                            </li>
                            <li>
                                <i className="fa-regular fa-clock" aria-hidden="true" />
                                <span>9:30 AM to 6:30 PM (Mon–Sun)</span>
                            </li>
                            <li>
                                <i className="fa-regular fa-envelope" aria-hidden="true" />
                                <a href="mailto:feedback@GreenAcre.com">feedback@GreenAcre.com</a>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
            <div className="ga-footer__bottom">
                <div className="ga-container ga-footer__bottom-inner">
                    <p className="mb-0">© {new Date().getFullYear()} Green Acre. All rights reserved.</p>
                    <Link to="/terms">Terms</Link>
                </div>
            </div>
        </footer>
    );
}

export default Footer;
