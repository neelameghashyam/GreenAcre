import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import Offcanvas from 'react-bootstrap/Offcanvas';
import { ROLE_LABELS } from '../utils/labels';
import '../styles/pages/dashboard.css';

// Staff dashboard shell: sidebar of grouped links (off-canvas below 992px) + content.
// `groups` = [{ label, links: [{ to, label, icon, end }] }]
export default function DashboardLayout({ role, groups, children }) {
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);

    return (
        <div className="page-dashboard ga-container">
            <button type="button" className="btn btn-outline-primary dash-menu-btn" onClick={() => setOpen(true)} aria-controls="dash-sidebar" aria-expanded={open}>
                <i className="fa-solid fa-bars me-2" aria-hidden="true" />
                Menu
            </button>
            <div className="dash-grid">
                <Offcanvas
                    id="dash-sidebar"
                    show={open}
                    onHide={close}
                    responsive="lg"
                    placement="start"
                    className="dash-sidebar"
                    aria-labelledby="dash-sidebar-title"
                >
                    <Offcanvas.Header closeButton>
                        <Offcanvas.Title as="h2" className="h5 mb-0">Dashboard menu</Offcanvas.Title>
                    </Offcanvas.Header>
                    <Offcanvas.Body>
                        <nav className="dash-nav" aria-labelledby="dash-sidebar-title">
                            <div className="dash-nav__head">
                                <span id="dash-sidebar-title" className="dash-nav__title">
                                    {ROLE_LABELS[role] || 'Staff'} workspace
                                </span>
                                <span className={`ga-badge ${role === 'admin' ? 'ga-badge--gold' : 'ga-badge--info'}`}>{ROLE_LABELS[role] || role}</span>
                            </div>
                            {groups.map((g) => (
                                <div className="dash-nav__group" key={g.label}>
                                    <span className="dash-nav__label">{g.label}</span>
                                    <ul>
                                        {g.links.map((l) => (
                                            <li key={l.to + l.label}>
                                                <NavLink to={l.to} end={l.end} className="dash-nav__link" onClick={close}>
                                                    <i className={`fa-solid ${l.icon}`} aria-hidden="true" />
                                                    <span>{l.label}</span>
                                                </NavLink>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </nav>
                    </Offcanvas.Body>
                </Offcanvas>
                <div className="dash-content">{children}</div>
            </div>
        </div>
    );
}
