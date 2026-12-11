import { Link } from 'react-router-dom';
import { Card } from '../ui';
import { formatDate, propertyTitle } from '../../utils/format';
import { ROLE_LABELS } from '../../utils/labels';

// Sidebar groups for each staff role. Every link is an existing route.
export const staffGroups = (role) => [
    {
        label: 'Overview',
        links: [{ to: role === 'admin' ? '/admin-dashboard' : '/moderator-dashboard', label: 'Overview', icon: 'fa-gauge-high', end: true }],
    },
    {
        label: 'Moderation',
        links: [
            { to: '/all-properties', label: role === 'admin' ? 'Properties' : 'Property queue', icon: 'fa-house-circle-check' },
            { to: '/all-auctions', label: role === 'admin' ? 'Auctions' : 'Auction queue', icon: 'fa-gavel' },
            { to: '/results-calculation-auctions', label: 'Results', icon: 'fa-trophy' },
            { to: '/list-users', label: 'Users', icon: 'fa-users' },
        ],
    },
    {
        label: 'Content',
        links: [
            { to: '/articles', label: 'Articles', icon: 'fa-newspaper', end: true },
            { to: '/article', label: 'New article', icon: 'fa-pen-to-square', end: true },
        ],
    },
    {
        label: 'My listings',
        links: [
            { to: '/my-properties', label: 'My Properties', icon: 'fa-house' },
            { to: '/my-auctions', label: 'My Auctions', icon: 'fa-clipboard-list' },
        ],
    },
];

// Short list of items with inline actions; `render(item)` returns { title, sub, actions }.
export function AttentionCard({ title, items, render, emptyText, moreTo, moreLabel }) {
    return (
        <Card
            title={title}
            titleAs="h3"
            actions={moreTo ? <Link to={moreTo} className="small fw-semibold">{moreLabel || 'View all'}</Link> : null}
        >
            {items.length === 0 ? (
                <p className="dash-list__empty">{emptyText}</p>
            ) : (
                <ul className="dash-list dash-list--stack">
                    {items.map((item) => {
                        const r = render(item);
                        return (
                            <li key={item._id}>
                                <span className="dash-list__main">
                                    <span className="dash-list__title">{r.title}</span>
                                    {r.sub && <span className="dash-list__sub">{r.sub}</span>}
                                </span>
                                {r.actions && <span className="dash-list__actions">{r.actions}</span>}
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}

// Latest events derived from createdAt timestamps of the fetched data (no event log exists).
export function recentActivity({ users, posts, auctions }, limit = 8) {
    const events = [];
    (users || []).forEach((u) =>
        events.push({ id: `u${u._id}`, at: u.createdAt, icon: 'fa-user-plus', text: `${u.name || 'A user'} joined`, sub: ROLE_LABELS[u.role] || u.role })
    );
    (posts || []).forEach((p) =>
        events.push({ id: `p${p._id}`, at: p.createdAt, icon: 'fa-house', text: `New listing: ${propertyTitle(p)}`, sub: p.approved ? 'Approved' : 'Pending approval', to: `/property/${p._id}` })
    );
    (auctions || []).forEach((a) =>
        events.push({ id: `a${a._id}`, at: a.createdAt, icon: 'fa-gavel', text: `New auction: ${a.title}`, sub: a.approved ? 'Approved' : 'Pending approval', to: `/auction/${a._id}` })
    );
    return events
        .filter((e) => e.at)
        .sort((a, b) => new Date(b.at) - new Date(a.at))
        .slice(0, limit);
}

export function ActivityCard({ events }) {
    return (
        <Card title="Recent activity" titleAs="h3">
            {events.length === 0 ? (
                <p className="dash-list__empty">Nothing yet.</p>
            ) : (
                <ul className="dash-list">
                    {events.map((e) => (
                        <li key={e.id}>
                            <span className="dash-activity__icon" aria-hidden="true">
                                <i className={`fa-solid ${e.icon}`} />
                            </span>
                            <span className="dash-list__main">
                                {e.to ? (
                                    <Link to={e.to} className="dash-list__title">{e.text}</Link>
                                ) : (
                                    <span className="dash-list__title">{e.text}</span>
                                )}
                                <span className="dash-list__sub">
                                    {e.sub} · {formatDate(e.at)}
                                </span>
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </Card>
    );
}
