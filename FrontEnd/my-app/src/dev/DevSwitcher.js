import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import axios from '../config/axios';
import AuthContext from '../context/AuthContext';
import './DevSwitcher.css';

const RECENT_KEY = 'devRecentUsers';
const FLASH_KEY = 'devSwitchFlash';
const RECENT_LIMIT = 8;
const ROLES = ['admin', 'moderator', 'user'];

const readRecent = () => {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; }
};

const errorText = (err) =>
    err.response?.data?.error || (err.response ? `Request failed (${err.response.status})` : 'Backend not reachable: is it running with DEV_MODE=true?');

function UserRow({ user, current, onPick }) {
    return (
        <button
            type="button"
            className={`dev-user-row${current ? ' is-current' : ''}`}
            onClick={() => !current && onPick(user)}
            title={current ? 'You are logged in as this user' : `Log in as ${user.email}`}
        >
            <span className="dev-user-email">
                <span className={`dev-role-dot role-${user.role}`} />
                {user.email}
                {current && <span className="dev-current-tag">current</span>}
            </span>
            <span className="dev-user-meta">{user.name || 'No name'} · {user.role}</span>
        </button>
    );
}

function UsersTab({ currentId, onPick }) {
    const [search, setSearch] = useState('');
    const [role, setRole] = useState('');
    // null until the first response, so counts don't flash as 0
    const [data, setData] = useState(null);
    const [showAll, setShowAll] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const recent = useMemo(readRecent, []);

    const filtering = Boolean(search.trim() || role);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get('/api/dev/users', {
                params: { search: search.trim() || undefined, role: role || undefined, limit: 500 }
            });
            setData(res.data);
            setError('');
        } catch (err) {
            setError(errorText(err));
        } finally {
            setLoading(false);
        }
    }, [search, role]);

    useEffect(() => {
        const t = setTimeout(load, 250);
        return () => clearTimeout(t);
    }, [load]);

    const seedDemo = async () => {
        try {
            const res = await axios.post('/api/dev/seed-demo');
            toast(res.data.created.length
                ? `Created ${res.data.created.length} demo account(s). Password: ${res.data.password}`
                : 'Demo accounts already exist', { autoClose: 4000 });
            load();
        } catch (err) {
            toast.error(errorText(err));
        }
    };

    const counts = data?.counts || {};
    const total = data ? Object.values(counts).reduce((a, b) => a + b, 0) : null;
    const count = (n) => (n == null ? '…' : n);
    // Without a search, show recent users first (like a quick-switch list);
    // fall back to everyone if nothing has been used yet.
    const showRecent = !filtering && !showAll && recent.length > 0;
    const list = showRecent ? recent : data?.users || [];

    return (
        <>
            <input
                className="dev-search"
                placeholder="Search name, email, role…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
            />
            <div className="dev-chips">
                <button type="button" className={`dev-chip${!role ? ' active' : ''}`} onClick={() => setRole('')}>
                    All <span>{count(total)}</span>
                </button>
                {ROLES.map((r) => (
                    <button key={r} type="button" className={`dev-chip${role === r ? ' active' : ''}`} onClick={() => setRole(r)}>
                        {r[0].toUpperCase() + r.slice(1)} <span>{count(data && (counts[r] ?? 0))}</span>
                    </button>
                ))}
            </div>

            {error && <div className="dev-error">{error}</div>}

            <div className="dev-section-title">
                {showRecent ? 'Recent' : filtering ? `Results (${count(data?.total)})` : `All users (${count(data?.total)})`}
                {loading && <span className="dev-loading">loading…</span>}
            </div>

            <div className="dev-list">
                {list.map((u) => (
                    <UserRow key={u._id} user={u} current={String(u._id) === String(currentId)} onPick={onPick} />
                ))}
                {!loading && !error && list.length === 0 && (
                    <div className="dev-empty">No users found.</div>
                )}
            </div>

            {showRecent && (
                <button type="button" className="dev-show-all" onClick={() => setShowAll(true)}>
                    Show all {total ?? ''} users
                </button>
            )}
            {!filtering && showAll && recent.length > 0 && (
                <button type="button" className="dev-show-all" onClick={() => setShowAll(false)}>
                    Back to recent
                </button>
            )}

            {data && (!counts.moderator || !counts.admin || !counts.user) && !error && (
                <button type="button" className="dev-show-all" onClick={seedDemo}>
                    Create demo accounts (one per role)
                </button>
            )}
        </>
    );
}

function EmailTab() {
    const [mails, setMails] = useState([]);
    const [openId, setOpenId] = useState(null);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        try {
            const res = await axios.get('/api/dev/mails');
            setMails(res.data);
            setError('');
        } catch (err) {
            setError(errorText(err));
        }
    }, []);

    useEffect(() => {
        load();
        const t = setInterval(load, 5000);
        return () => clearInterval(t);
    }, [load]);

    const clear = async () => {
        await axios.delete('/api/dev/mails').catch(() => {});
        setOpenId(null);
        load();
    };

    return (
        <>
            <div className="dev-section-title">
                Outbox ({mails.length})
                <span className="dev-actions">
                    <button type="button" onClick={load}>Refresh</button>
                    <button type="button" onClick={clear} disabled={!mails.length}>Clear</button>
                </span>
            </div>
            <p className="dev-hint">In dev mode emails are kept here instead of being sent.</p>
            {error && <div className="dev-error">{error}</div>}
            <div className="dev-list">
                {mails.map((m) => (
                    <div key={m.id} className="dev-mail">
                        <button type="button" className="dev-user-row" onClick={() => setOpenId(openId === m.id ? null : m.id)}>
                            <span className="dev-user-email">{m.subject || '(no subject)'}</span>
                            <span className="dev-user-meta">to {m.to} · {new Date(m.sentAt).toLocaleTimeString()}</span>
                        </button>
                        {openId === m.id && (
                            <div className="dev-mail-body">
                                {m.html
                                    // sandbox="" blocks scripts and links inside the mail
                                    ? <iframe title={`mail-${m.id}`} sandbox="" srcDoc={m.html} />
                                    : <pre>{m.text}</pre>}
                                {m.attachments?.length > 0 && <div className="dev-user-meta">Attachments: {m.attachments.join(', ')}</div>}
                            </div>
                        )}
                    </div>
                ))}
                {!error && mails.length === 0 && <div className="dev-empty">No emails yet. Try "Forgot password".</div>}
            </div>
        </>
    );
}

export default function DevSwitcher() {
    const { state, handleLogout } = useContext(AuthContext);
    const [open, setOpen] = useState(false);
    const [tab, setTab] = useState('users');

    // Toast left by the previous page after a switch (the page reloads so every
    // screen refetches its data as the new user).
    useEffect(() => {
        const flash = sessionStorage.getItem(FLASH_KEY);
        if (flash) {
            sessionStorage.removeItem(FLASH_KEY);
            toast(flash, { autoClose: 1500 });
        }
    }, []);

    // Ctrl+Shift+U toggles the panel, Escape closes it.
    useEffect(() => {
        const onKey = (e) => {
            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'u') { e.preventDefault(); setOpen((o) => !o); }
            if (e.key === 'Escape') setOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const switchTo = async (user) => {
        try {
            const res = await axios.post(`/api/dev/login/${user._id}`);
            localStorage.setItem('token', res.data.token);
            const entry = { _id: user._id, name: user.name, email: user.email, role: res.data.user.role };
            const recent = [entry, ...readRecent().filter((u) => u._id !== user._id)].slice(0, RECENT_LIMIT);
            localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
            sessionStorage.setItem(FLASH_KEY, `Now logged in as ${user.email} (${entry.role})`);
            window.location.reload();
        } catch (err) {
            toast.error(errorText(err));
        }
    };

    return (
        <div className="dev-switcher">
            {!open && (
                <button type="button" className="dev-tab" onClick={() => setOpen(true)} title="User switcher (Ctrl+Shift+U)">
                    <span>‹</span> DEV
                </button>
            )}
            {open && <div className="dev-backdrop" onClick={() => setOpen(false)} />}
            <aside className={`dev-panel${open ? ' open' : ''}`} aria-hidden={!open}>
                <header className="dev-header">
                    <h2>User switcher</h2>
                    <button type="button" className="dev-close" onClick={() => setOpen(false)} aria-label="Close">×</button>
                </header>

                <div className="dev-whoami">
                    <span>
                        {state.user
                            ? <>Logged in as <b>{state.user.email}</b> · {state.user.role}</>
                            : 'Not logged in'}
                    </span>
                    {state.user && (
                        <button type="button" onClick={() => { setOpen(false); handleLogout(); }}>Log out</button>
                    )}
                </div>

                <div className="dev-tabs">
                    <button type="button" className={`dev-chip${tab === 'users' ? ' active' : ''}`} onClick={() => setTab('users')}>Users</button>
                    <button type="button" className={`dev-chip${tab === 'email' ? ' active' : ''}`} onClick={() => setTab('email')}>Email</button>
                </div>

                {open && (tab === 'users'
                    ? <UsersTab currentId={state.user?._id} onPick={switchTo} />
                    : <EmailTab />)}
            </aside>
        </div>
    );
}
