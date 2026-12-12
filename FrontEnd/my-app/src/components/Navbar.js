import { useContext, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Dropdown from 'react-bootstrap/Dropdown';
import Offcanvas from 'react-bootstrap/Offcanvas';
import AuthContext from '../context/AuthContext';
import { Avatar, Logo, StatusBadge } from './ui';
import '../styles/layout/navbar.css';

// Keep in step with the breakpoint in navbar.css.
const DESKTOP_MIN = 992;

// Right-hand menus open from buttons shorter than the bar, so push them below its bottom edge.
const BELOW_BAR = { modifiers: [{ name: 'offset', options: { offset: [0, 20] } }] };

const TOOL_LINKS = [
    { to: '/area-converter', label: 'Area converter', hint: 'Convert acres, hectares and more', icon: 'fa-solid fa-ruler-combined' },
    { to: '/rent-receipt', label: 'Rent receipt', hint: 'Fill in a form, download a PDF', icon: 'fa-solid fa-file-invoice' },
];

const POST_LINKS = [
    { to: '/property', label: 'Create Property', hint: 'List land at a price you set', icon: 'fa-solid fa-map-location-dot' },
    { to: '/auction', label: 'Create Auction', hint: 'Sell land, machinery or livestock', icon: 'fa-solid fa-gavel' },
];

const LIVE_AUCTIONS = { to: '/auctions', label: 'Live auctions', hint: 'Open for bids or starting soon', icon: 'fa-solid fa-gavel' };
// Results show winners' names, so this page is for logged-in users only.
const COMPLETED_AUCTIONS = { to: '/completed-auctions', label: 'Completed auctions', hint: 'Final prices and winners', icon: 'fa-solid fa-trophy' };

const ACCOUNT_LINKS = [
    { to: '/profile', label: 'Profile', icon: 'fa-regular fa-user' },
    { to: '/my-properties', label: 'My Properties', icon: 'fa-solid fa-house' },
    { to: '/my-auctions', label: 'My Auctions', icon: 'fa-solid fa-gavel' },
];

// Same role rules as the routes in App.js.
const STAFF_LINKS = [
    { to: '/all-properties', label: 'All properties', icon: 'fa-solid fa-map-location-dot' },
    { to: '/all-auctions', label: 'All auctions', icon: 'fa-solid fa-gavel' },
    { to: '/results-calculation-auctions', label: 'Auction results', icon: 'fa-solid fa-trophy' },
    { to: '/list-users', label: 'Users', icon: 'fa-solid fa-users', adminOnly: true },
    { to: '/article', label: 'New article', icon: 'fa-solid fa-pen-nib', end: true },
];

const DASHBOARDS = {
    admin: { to: '/admin-dashboard', role: 'Admin' },
    moderator: { to: '/moderator-dashboard', role: 'Moderator' },
};

// The section a page belongs to, including detail pages such as /property/:id.
const sectionOf = (pathname) => {
    if (pathname === '/home' || pathname.startsWith('/property/')) return 'properties';
    if (pathname === '/auctions' || pathname === '/completed-auctions' || pathname.startsWith('/auction/')) return 'auctions';
    if (pathname === '/articles' || pathname.startsWith('/article/')) return 'articles';
    if (TOOL_LINKS.some((l) => l.to === pathname)) return 'tools';
    return null;
};

const Icon = ({ name }) => <i className={name} aria-hidden="true" />;
const Chevron = () => <i className="fa-solid fa-chevron-down ga-nav__chevron" aria-hidden="true" />;

const TopLink = ({ to, active, children }) => (
    <Link to={to} className={`ga-nav__link${active ? ' is-active' : ''}`} aria-current={active ? 'page' : undefined}>
        {children}
    </Link>
);

// Dropdown row: icon tile, label and a short hint.
const RichItem = ({ to, label, hint, icon }) => (
    <Dropdown.Item as={NavLink} to={to} end className="ga-nav__rich">
        <span className="ga-nav__tile"><Icon name={icon} /></span>
        <span>
            <span className="ga-nav__rich-label">{label}</span>
            <span className="ga-nav__rich-hint">{hint}</span>
        </span>
    </Dropdown.Item>
);

const TopMenu = ({ id, label, links, active }) => (
    <Dropdown className="ga-nav__menu">
        <Dropdown.Toggle as="button" type="button" id={id} className={`ga-nav__link${active ? ' is-active' : ''}`}>
            {label} <Chevron />
        </Dropdown.Toggle>
        <Dropdown.Menu renderOnMount>
            {links.map((l) => <RichItem key={l.to} {...l} />)}
        </Dropdown.Menu>
    </Dropdown>
);

const PlainItem = ({ to, label, icon, end }) => (
    <Dropdown.Item as={NavLink} to={to} end={end}>
        <Icon name={icon} /> {label}
    </Dropdown.Item>
);

const Identity = ({ user }) => (
    <div className="ga-nav__identity">
        <Avatar name={user.name || user.email} size={44} />
        <div className="ga-nav__identity-text">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
        </div>
        <StatusBadge status={user.role} />
    </div>
);

const PanelGroup = ({ title, links, onNavigate }) => (
    <div className="ga-nav__group">
        {title && <p className="ga-nav__group-title">{title}</p>}
        {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} onClick={onNavigate} className="ga-nav__row">
                <Icon name={l.icon} /> {l.label}
            </NavLink>
        ))}
    </div>
);

const Navbar = () => {
    const { state, handleLogout } = useContext(AuthContext);
    const { pathname } = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    const { user, isLoggedIn } = state;
    const role = user?.role;
    const dashboard = DASHBOARDS[role];
    const staffTitle = role === 'admin' ? 'Administration' : 'Moderation';
    const staffLinks = dashboard ? STAFF_LINKS.filter((l) => !l.adminOnly || role === 'admin') : [];
    const section = sectionOf(pathname);
    const firstName = user?.name?.trim().split(/\s+/)[0] || 'Account';
    const closeMenu = () => setMenuOpen(false);

    // Close the mobile menu after navigating, or when the window grows to desktop size.
    useEffect(() => setMenuOpen(false), [pathname]);
    useEffect(() => {
        const onResize = () => window.innerWidth >= DESKTOP_MIN && setMenuOpen(false);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 4);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return (
        <header className={`ga-nav${scrolled ? ' is-scrolled' : ''}`}>
            <div className="ga-container ga-nav__inner">
                <Link to="/" className="ga-nav__brand">
                    <Logo alt="GreenAcre home" />
                </Link>

                {/* Desktop */}
                <nav className="ga-nav__primary" aria-label="Main">
                    <TopLink to="/home" active={section === 'properties'}>Properties</TopLink>
                    {isLoggedIn ? (
                        <TopMenu id="auctionDropdown" label="Auctions" links={[LIVE_AUCTIONS, COMPLETED_AUCTIONS]} active={section === 'auctions'} />
                    ) : (
                        <TopLink to="/auctions" active={section === 'auctions'}>Auctions</TopLink>
                    )}
                    <TopLink to="/articles" active={section === 'articles'}>Articles</TopLink>
                    <TopMenu id="toolsDropdown" label="Tools" links={TOOL_LINKS} active={section === 'tools'} />
                </nav>

                <div className="ga-nav__actions">
                    {dashboard && (
                        <TopLink to={dashboard.to} active={pathname === dashboard.to}>
                            <span className="ga-visually-hidden">{dashboard.role} </span>Dashboard
                        </TopLink>
                    )}
                    {!isLoggedIn && (
                        <>
                            <TopLink to="/login" active={pathname === '/login'}>Login</TopLink>
                            <TopLink to="/register" active={pathname === '/register'}>Register</TopLink>
                        </>
                    )}

                    <Dropdown align="end" className="ga-nav__menu">
                        <Dropdown.Toggle as="button" type="button" id="postPropertyDropdown" className="btn ga-nav__post">
                            Post Property <Chevron />
                        </Dropdown.Toggle>
                        <Dropdown.Menu renderOnMount popperConfig={BELOW_BAR}>
                            {POST_LINKS.map((l) => <RichItem key={l.to} {...l} />)}
                            <p className="ga-nav__note">Our team reviews every post before it goes live.</p>
                        </Dropdown.Menu>
                    </Dropdown>

                    {isLoggedIn && (
                        <Dropdown align="end" className="ga-nav__menu">
                            <Dropdown.Toggle as="button" type="button" id="accountDropdown" className="ga-nav__account">
                                <Avatar name={user?.name || user?.email || ''} size={40} />
                                <span className="ga-visually-hidden">Account menu: </span>
                                <span className="ga-nav__account-name">{firstName}</span>
                                <Chevron />
                            </Dropdown.Toggle>
                            <Dropdown.Menu renderOnMount popperConfig={BELOW_BAR} className={`ga-nav__account-menu${dashboard ? ' is-staff' : ''}`}>
                                {user && <Identity user={user} />}
                                <div className="ga-nav__columns">
                                    <div>
                                        {dashboard && <p className="ga-nav__group-title">Your account</p>}
                                        {ACCOUNT_LINKS.map((l) => <PlainItem key={l.to} {...l} />)}
                                    </div>
                                    {dashboard && (
                                        <div>
                                            <p className="ga-nav__group-title">{staffTitle}</p>
                                            {staffLinks.map((l) => <PlainItem key={l.to} {...l} />)}
                                        </div>
                                    )}
                                </div>
                                <Dropdown.Divider />
                                <Dropdown.Item as="button" type="button" onClick={handleLogout} className="ga-nav__logout">
                                    <Icon name="fa-solid fa-arrow-right-from-bracket" /> Logout
                                </Dropdown.Item>
                            </Dropdown.Menu>
                        </Dropdown>
                    )}
                </div>

                {/* Mobile and tablet */}
                <div className="ga-nav__compact">
                    {isLoggedIn ? (
                        <Link to="/profile" className="ga-nav__me" aria-label="Your profile">
                            <Avatar name={user?.name || user?.email || ''} size={36} />
                        </Link>
                    ) : (
                        <Link to="/login" className="ga-nav__compact-login">Login</Link>
                    )}
                    <button
                        type="button"
                        className="ga-nav__toggle"
                        onClick={() => setMenuOpen(true)}
                        aria-expanded={menuOpen}
                        aria-haspopup="dialog"
                        aria-label="Open menu"
                    >
                        <span className="ga-nav__bars" aria-hidden="true" />
                    </button>
                </div>
            </div>

            <Offcanvas show={menuOpen} onHide={closeMenu} placement="end" className="ga-nav__panel" aria-label="Menu">
                <div className="ga-nav__panel-head">
                    <Logo alt="GreenAcre" />
                    <button type="button" className="ga-nav__close" onClick={closeMenu} aria-label="Close menu">
                        <Icon name="fa-solid fa-xmark" />
                    </button>
                </div>

                <Offcanvas.Body className="ga-nav__panel-body">
                    {user && <Identity user={user} />}
                    <nav aria-label="Menu">
                        <PanelGroup
                            onNavigate={closeMenu}
                            links={[
                                ...(dashboard ? [{ to: dashboard.to, label: `${dashboard.role} Dashboard`, icon: 'fa-solid fa-gauge-high' }] : []),
                                { to: '/home', label: 'Properties', icon: 'fa-solid fa-map-location-dot' },
                                { ...LIVE_AUCTIONS, label: isLoggedIn ? LIVE_AUCTIONS.label : 'Auctions' },
                                ...(isLoggedIn ? [COMPLETED_AUCTIONS] : []),
                                { to: '/articles', label: 'Articles', icon: 'fa-regular fa-newspaper' },
                            ]}
                        />
                        <PanelGroup title="Tools" links={TOOL_LINKS} onNavigate={closeMenu} />
                        {isLoggedIn && (
                            <PanelGroup title="Your account" links={ACCOUNT_LINKS} onNavigate={closeMenu} />
                        )}
                        {dashboard && (
                            <PanelGroup title={staffTitle} links={staffLinks} onNavigate={closeMenu} />
                        )}
                    </nav>
                    {isLoggedIn && (
                        <button type="button" onClick={() => { closeMenu(); handleLogout(); }} className="ga-nav__row ga-nav__logout">
                            <Icon name="fa-solid fa-arrow-right-from-bracket" /> Logout
                        </button>
                    )}
                </Offcanvas.Body>

                <div className="ga-nav__panel-foot">
                    {isLoggedIn ? (
                        <>
                            <Link to="/property" onClick={closeMenu} className="btn btn-primary">Create Property</Link>
                            <Link to="/auction" onClick={closeMenu} className="btn btn-outline-primary">Create Auction</Link>
                        </>
                    ) : (
                        <>
                            <Link to="/register" onClick={closeMenu} className="btn btn-primary">Register</Link>
                            <Link to="/login" onClick={closeMenu} className="btn btn-outline-primary">Login</Link>
                        </>
                    )}
                </div>
            </Offcanvas>
        </header>
    );
};

export default Navbar;
