import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import axios from '../config/axios';
import AuthContext from '../context/AuthContext';
import { Avatar, Badge, ConfirmModal, DataTable, EmptyState, ErrorState, Loader, PageHeader, Pagination, SearchBar, StatCard, paginate } from '../components/ui';
import { formatDate, formatNumber } from '../utils/format';
import { ROLE_LABELS } from '../utils/labels';
import '../styles/pages/properties.css';
import '../styles/pages/users.css';

const auth = () => ({ headers: { Authorization: localStorage.getItem('token') } });
const ROLES = ['admin', 'moderator', 'user'];
const ROLE_TONE = { admin: 'gold', moderator: 'info', user: 'neutral' };
const PER_PAGE = 20;
const norm = (v) => String(v ?? '').toLowerCase();

export default function ListUsers() {
    const { state } = useContext(AuthContext);
    const me = state.user || {};
    const isAdmin = me.role === 'admin';

    const [users, setUsers] = useState(null);
    const [error, setError] = useState(false);
    const [query, setQuery] = useState('');
    const [role, setRole] = useState('all');
    const [sort, setSort] = useState('newest');
    const [page, setPage] = useState(1);
    const [busyId, setBusyId] = useState(null);
    const [toDelete, setToDelete] = useState(null);

    const load = useCallback(async () => {
        setError(false);
        setUsers(null);
        try {
            const response = await axios.get('/api/user/accounts', auth());
            setUsers(response.data);
        } catch {
            setError(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const handleChangeRole = async (id, newRole) => {
        if (!newRole) return;
        const before = users;
        setBusyId(id);
        setUsers((list) => list.map((u) => (u._id === id ? { ...u, role: newRole } : u)));
        try {
            const response = await axios.put(`/api/user/role/${id}`, { role: newRole }, auth());
            setUsers((list) => list.map((u) => (u._id === id ? { ...u, ...response.data } : u)));
            toast.success(`Role changed to ${ROLE_LABELS[newRole]}`);
        } catch {
            setUsers(before);
            toast.error('Failed to change role');
        } finally {
            setBusyId(null);
        }
    };

    const handleDeleteUser = async () => {
        if (!toDelete) return;
        const id = toDelete._id;
        setBusyId(id);
        try {
            await axios.delete(`/api/user/deleteUser/${id}`, auth());
            setUsers((list) => list.filter((u) => u._id !== id));
            toast.success('User removed');
            setToDelete(null);
        } catch {
            toast.error('Failed to remove user');
        } finally {
            setBusyId(null);
        }
    };

    const list = useMemo(() => users || [], [users]);
    const counts = useMemo(() => {
        const c = { all: list.length, admin: 0, moderator: 0, user: 0 };
        list.forEach((u) => {
            if (c[u.role] !== undefined) c[u.role] += 1;
        });
        return c;
    }, [list]);

    const rows = useMemo(() => {
        const q = norm(query).trim();
        const out = list
            .filter((u) => role === 'all' || u.role === role)
            .filter((u) => !q || [u.name, u.email, u.phone].some((v) => norm(v).includes(q)));
        if (sort === 'name') out.sort((a, b) => norm(a.name).localeCompare(norm(b.name)));
        else out.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        return out;
    }, [list, query, role, sort]);

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const current = Math.min(page, totalPages);
    const pageRows = paginate(rows, current, PER_PAGE);

    const columns = [
        {
            key: 'user',
            header: 'User',
            render: (u) => (
                <div className="users-who">
                    <Avatar name={u.name} size={40} />
                    <div className="users-who__text">
                        <span className="mod-cell-title">
                            {u.name}
                            {u._id === me._id && <span className="mod-cell-sub d-inline ms-2">(you)</span>}
                        </span>
                        <span className="mod-cell-sub">{u.email}</span>
                    </div>
                </div>
            ),
        },
        { key: 'phone', header: 'Phone', render: (u) => (u.phone ? <a href={`tel:${u.phone}`}>{u.phone}</a> : '—') },
        {
            key: 'role',
            header: 'Role',
            render: (u) =>
                isAdmin && u._id !== me._id ? (
                    <select
                        className="form-select form-select-sm users-role"
                        value={u.role}
                        onChange={(e) => handleChangeRole(u._id, e.target.value)}
                        disabled={busyId === u._id}
                        aria-label={`Role for ${u.name}`}
                    >
                        {ROLES.map((r) => (
                            <option value={r} key={r}>
                                {ROLE_LABELS[r]}
                            </option>
                        ))}
                    </select>
                ) : (
                    <Badge tone={ROLE_TONE[u.role] || 'neutral'}>{ROLE_LABELS[u.role] || u.role}</Badge>
                ),
        },
        { key: 'joined', header: 'Joined', render: (u) => formatDate(u.createdAt) },
    ];
    if (isAdmin) {
        columns.push({
            key: 'actions',
            header: <span className="ga-visually-hidden">Actions</span>,
            render: (u) =>
                u._id !== me._id ? (
                    <div className="mod-actions">
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(u)} disabled={busyId === u._id}>
                            Remove
                        </button>
                    </div>
                ) : null,
        });
    }

    const tabs = [
        { key: 'all', label: 'All' },
        { key: 'admin', label: 'Admins' },
        { key: 'moderator', label: 'Moderators' },
        { key: 'user', label: 'Users' },
    ];

    return (
        <div className="page-moderation page-users ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Users' }]}
                eyebrow="Staff"
                title="Users"
                subtitle={isAdmin ? 'Everyone with a GreenAcre account. Change roles or remove accounts.' : 'Everyone with a GreenAcre account. Only admins can change roles or remove accounts.'}
            />

            {error ? (
                <ErrorState title="Couldn't load users" onRetry={load} />
            ) : users === null ? (
                <Loader label="Loading users" />
            ) : (
                <>
                    <div className="ga-stats mod-stats users-stats">
                        <StatCard label="Total accounts" value={formatNumber(counts.all)} icon="fa-solid fa-users" tone="info" />
                        <StatCard label="Admins" value={formatNumber(counts.admin)} icon="fa-solid fa-user-shield" tone="gold" />
                        <StatCard label="Moderators" value={formatNumber(counts.moderator)} icon="fa-solid fa-user-check" tone="forest" />
                        <StatCard label="Users" value={formatNumber(counts.user)} icon="fa-solid fa-user" tone="neutral" />
                    </div>

                    <div className="mod-controls">
                        <div className="ga-tabs" role="tablist" aria-label="Filter by role">
                            {tabs.map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    role="tab"
                                    className="ga-tabs__tab"
                                    aria-selected={role === t.key}
                                    onClick={() => {
                                        setRole(t.key);
                                        setPage(1);
                                    }}
                                >
                                    {t.label}
                                    <span className="ga-tabs__count">{counts[t.key]}</span>
                                </button>
                            ))}
                        </div>
                        <div className="ga-toolbar">
                            <SearchBar
                                id="users-search"
                                value={query}
                                onSearch={(v) => {
                                    setQuery(v);
                                    setPage(1);
                                }}
                                placeholder="Search name, email or phone"
                                label="Search users"
                            />
                            <label className="ga-visually-hidden" htmlFor="users-sort">
                                Sort users
                            </label>
                            <select id="users-sort" className="form-select users-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                                <option value="newest">Newest first</option>
                                <option value="name">Name A–Z</option>
                            </select>
                        </div>
                    </div>

                    <DataTable
                        caption="User accounts"
                        columns={columns}
                        rows={pageRows}
                        rowClassName={() => 'user-row'}
                        empty={<EmptyState icon="fa-solid fa-user-slash" title="No users found">Try a different search or role filter.</EmptyState>}
                    />
                    <Pagination page={current} totalPages={totalPages} onChange={setPage} label="Users pages" />
                </>
            )}

            <ConfirmModal
                show={!!toDelete}
                title="Remove this user?"
                confirmLabel="Remove user"
                busy={!!toDelete && busyId === toDelete._id}
                onConfirm={handleDeleteUser}
                onCancel={() => setToDelete(null)}
            >
                {toDelete && (
                    <>
                        <strong>{toDelete.name}</strong> ({toDelete.email}) will lose access to their account. This can't be undone.
                    </>
                )}
            </ConfirmModal>
        </div>
    );
}
