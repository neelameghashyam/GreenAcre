import { useContext, useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import BsNavbar from 'react-bootstrap/Navbar';
import Nav from 'react-bootstrap/Nav';
import NavDropdown from 'react-bootstrap/NavDropdown';
import Offcanvas from 'react-bootstrap/Offcanvas';
import AuthContext from '../context/AuthContext';
import logo from '../bgImgs/Green_Acre.png';
import { Avatar, StatusBadge } from './ui';
import '../styles/layout/navbar.css';

// Staff links shown in the account menu. Same role rules as the routes in App.js.
const STAFF_LINKS = [
    { to: '/all-properties', label: 'All properties', icon: 'fa-solid fa-map-location-dot' },
    { to: '/all-auctions', label: 'All auctions', icon: 'fa-solid fa-gavel' },
    { to: '/results-calculation-auctions', label: 'Auction results', icon: 'fa-solid fa-trophy' },
    { to: '/list-users', label: 'Users', icon: 'fa-solid fa-users', adminOnly: true },
    { to: '/article', label: 'New article', icon: 'fa-solid fa-pen-nib' },
];

const isUnder = (pathname, paths) => paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

const Navbar = () => {
    const { state, handleLogout } = useContext(AuthContext);
    const { pathname } = useLocation();
    const [expanded, setExpanded] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    const user = state.user;
    const role = user?.role;
    const isStaff = role === 'admin' || role === 'moderator';

    // Close the mobile menu after navigating.
    useEffect(() => setExpanded(false), [pathname]);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 4);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    const dropdownClass = (paths) => `ga-nav__dropdown${isUnder(pathname, paths) ? ' is-active' : ''}`;

    return (
        <BsNavbar
            expand="lg"
            sticky="top"
            expanded={expanded}
            onToggle={setExpanded}
            className={`ga-nav${scrolled ? ' is-scrolled' : ''}`}
            as="header"
        >
            <div className="ga-container ga-nav__inner">
                <BsNavbar.Brand as={Link} to="/" className="ga-nav__brand">
                    <img src={logo} alt="GreenAcre home" />
                </BsNavbar.Brand>

                <BsNavbar.Toggle aria-controls="ga-nav-menu" className="ga-nav__toggle">
                    <i className="fa-solid fa-bars" aria-hidden="true" />
                    <span className="ga-visually-hidden">Open menu</span>
                </BsNavbar.Toggle>

                <BsNavbar.Offcanvas id="ga-nav-menu" aria-labelledby="ga-nav-menu-title" placement="end" className="ga-nav__panel">
                    <Offcanvas.Header closeButton>
                        <Offcanvas.Title id="ga-nav-menu-title" as="div" className="ga-nav__panel-title">
                            <img src={logo} alt="GreenAcre" />
                        </Offcanvas.Title>
                    </Offcanvas.Header>
                    <Offcanvas.Body className="ga-nav__body">
                        <Nav as="nav" aria-label="Main" className="ga-nav__primary">
                            <NavDropdown
                                title="Properties"
                                id="propertiesDropdown"
                                renderMenuOnMount
                                className={dropdownClass(['/home', '/property', '/area-converter', '/rent-receipt'])}
                            >
                                <NavDropdown.Item as={NavLink} to="/home">
                                    <i className="fa-solid fa-magnifying-glass" aria-hidden="true" /> Browse properties
                                </NavDropdown.Item>
                                <NavDropdown.Item as={NavLink} to="/area-converter">
                                    <i className="fa-solid fa-ruler-combined" aria-hidden="true" /> Area converter
                                </NavDropdown.Item>
                                <NavDropdown.Item as={NavLink} to="/rent-receipt">
                                    <i className="fa-solid fa-file-invoice" aria-hidden="true" /> Rent receipt
                                </NavDropdown.Item>
                            </NavDropdown>

                            <NavDropdown
                                title="Auctions"
                                id="auctionDropdown"
                                renderMenuOnMount
                                className={dropdownClass(['/auctions', '/auction', '/completed-auctions', '/my-auctions'])}
                            >
                                <NavDropdown.Item as={NavLink} to="/auctions">
                                    <i className="fa-solid fa-gavel" aria-hidden="true" /> Live auctions
                                </NavDropdown.Item>
                                {/* Results show winners' names, so this page is for logged-in users only */}
                                {state.isLoggedIn && (
                                    <NavDropdown.Item as={NavLink} to="/completed-auctions">
                                        <i className="fa-solid fa-trophy" aria-hidden="true" /> Completed auctions
                                    </NavDropdown.Item>
                                )}
                            </NavDropdown>

                            <Nav.Link as={NavLink} to="/articles" className="ga-nav__link">
                                Articles
                            </Nav.Link>
                        </Nav>

                        <Nav className="ga-nav__secondary">
                            {role === 'admin' && (
                                <Nav.Link as={NavLink} to="/admin-dashboard" className="ga-nav__dashboard">
                                    <i className="fa-solid fa-gauge-high" aria-hidden="true" /> Admin Dashboard
                                </Nav.Link>
                            )}
                            {role === 'moderator' && (
                                <Nav.Link as={NavLink} to="/moderator-dashboard" className="ga-nav__dashboard">
                                    <i className="fa-solid fa-gauge-high" aria-hidden="true" /> Moderator Dashboard
                                </Nav.Link>
                            )}

                            <NavDropdown
                                title={
                                    <>
                                        <i className="fa-solid fa-plus" aria-hidden="true" /> Post Property
                                    </>
                                }
                                id="postPropertyDropdown"
                                renderMenuOnMount
                                align="end"
                                className="ga-nav__post"
                            >
                                <NavDropdown.Item as={NavLink} to="/property">
                                    <i className="fa-solid fa-house-chimney" aria-hidden="true" /> Create Property
                                </NavDropdown.Item>
                                <NavDropdown.Item as={NavLink} to="/auction">
                                    <i className="fa-solid fa-gavel" aria-hidden="true" /> Create Auction
                                </NavDropdown.Item>
                            </NavDropdown>

                            {state.isLoggedIn ? (
                                <NavDropdown
                                    title={
                                        <>
                                            <Avatar name={user?.name || user?.email || ''} size={36} />
                                            <span className="ga-nav__account-name">{user?.name || 'Account'}</span>
                                        </>
                                    }
                                    id="accountDropdown"
                                    renderMenuOnMount
                                    align="end"
                                    className="ga-nav__account"
                                >
                                    {user && (
                                        <div className="ga-nav__account-head">
                                            <Avatar name={user.name || user.email} size={40} />
                                            <div className="ga-nav__account-meta">
                                                <strong>{user.name}</strong>
                                                <span>{user.email}</span>
                                                <StatusBadge status={user.role} />
                                            </div>
                                        </div>
                                    )}
                                    <NavDropdown.Item as={NavLink} to="/profile">
                                        <i className="fa-regular fa-user" aria-hidden="true" /> Profile
                                    </NavDropdown.Item>
                                    <NavDropdown.Item as={NavLink} to="/my-properties">
                                        <i className="fa-solid fa-house" aria-hidden="true" /> My Properties
                                    </NavDropdown.Item>
                                    <NavDropdown.Item as={NavLink} to="/my-auctions">
                                        <i className="fa-solid fa-gavel" aria-hidden="true" /> My Auctions
                                    </NavDropdown.Item>
                                    {isStaff && (
                                        <>
                                            <NavDropdown.Divider />
                                            <NavDropdown.Header>{role === 'admin' ? 'Administration' : 'Moderation'}</NavDropdown.Header>
                                            {STAFF_LINKS.filter((l) => !l.adminOnly || role === 'admin').map((l) => (
                                                <NavDropdown.Item key={l.to} as={NavLink} to={l.to}>
                                                    <i className={l.icon} aria-hidden="true" /> {l.label}
                                                </NavDropdown.Item>
                                            ))}
                                        </>
                                    )}
                                    <NavDropdown.Divider />
                                    <NavDropdown.Item as="button" onClick={handleLogout} className="ga-nav__logout">
                                        <i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" /> Logout
                                    </NavDropdown.Item>
                                </NavDropdown>
                            ) : (
                                <div className="ga-nav__auth">
                                    <Link className="btn btn-link ga-nav__login" to="/login">
                                        Login
                                    </Link>
                                    <Link className="btn btn-outline-primary" to="/register">
                                        Register
                                    </Link>
                                </div>
                            )}
                        </Nav>
                    </Offcanvas.Body>
                </BsNavbar.Offcanvas>
            </div>
        </BsNavbar>
    );
};

export default Navbar;
