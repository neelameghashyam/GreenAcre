import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from '../../config/axios';
import fileUrl from '../../utils/fileUrl';
import { PROPERTY_TYPES } from '../../utils/labels';
import { formatDate, formatINR, formatNumber, propertyLocation } from '../../utils/format';
import {
    ConfirmModal,
    DataTable,
    EmptyState,
    ErrorState,
    Loader,
    PageHeader,
    Pagination,
    SearchBar,
    StatCard,
    StatusBadge,
    paginate,
} from '../../components/ui';
import '../../styles/pages/properties.css';

const PER_PAGE = 15;
const auth = () => ({ headers: { Authorization: localStorage.getItem('token') } });
const norm = (s) => (s || '').toString().toLowerCase();

export default function AllProperties() {
    const [posts, setPosts] = useState(null); // null = loading
    const [error, setError] = useState(false);
    const [tab, setTab] = useState(null); // null until data decides the default
    const [query, setQuery] = useState('');
    const [type, setType] = useState('');
    const [page, setPage] = useState(1);
    const [busyId, setBusyId] = useState(null);
    const [toDelete, setToDelete] = useState(null);

    const load = useCallback(async () => {
        setError(false);
        setPosts(null);
        try {
            const response = await axios.get('/api/property/posts', auth());
            setPosts(response.data);
            setTab((t) => t || (response.data.some((p) => !p.approved) ? 'pending' : 'all'));
        } catch (err) {
            console.error('Error fetching posts:', err);
            setError(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const approvePost = async (id) => {
        setBusyId(id);
        try {
            await axios.put(`/api/property/approve/${id}`, {}, auth());
            toast.success('Property approved');
            setPosts((list) => list.map((post) => (post._id === id ? { ...post, approved: true } : post)));
        } catch (err) {
            console.error('Error approving post:', err.response ? err.response.data : err.message);
            toast.error('Failed to approve property');
        } finally {
            setBusyId(null);
        }
    };

    const deletePost = async () => {
        const id = toDelete._id;
        setBusyId(id);
        try {
            await axios.delete(`/api/property/post-delete/${id}`, auth());
            toast.success('Property deleted');
            setPosts((list) => list.filter((post) => post._id !== id));
            setToDelete(null);
        } catch (err) {
            console.error('Error deleting post:', err.response ? err.response.data : err.message);
            toast.error('Failed to delete property');
        } finally {
            setBusyId(null);
        }
    };

    const list = posts || [];
    const approvedCount = list.filter((p) => p.approved).length;
    const pendingCount = list.length - approvedCount;

    const rows = useMemo(() => {
        const q = norm(query).trim();
        return (posts || [])
            .filter((p) => (tab === 'pending' ? !p.approved : tab === 'approved' ? p.approved : true))
            .filter((p) => !type || p.propertyType === type)
            .filter((p) => !q || [p.propertyType, p.type, p.city, p.state, p.address, p.description, p._id].some((v) => norm(v).includes(q)))
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }, [posts, tab, type, query]);

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const current = Math.min(page, totalPages);

    const columns = [
        {
            key: 'thumb',
            header: 'Photo',
            render: (p) =>
                p.file ? (
                    <img className="mod-thumb" src={fileUrl(p.file)} alt="" loading="lazy" />
                ) : (
                    <span className="mod-thumb" aria-hidden="true">
                        <i className="fa-solid fa-seedling" />
                    </span>
                ),
        },
        {
            key: 'property',
            header: 'Property',
            sortValue: (p) => p.propertyType || '',
            render: (p) => (
                <div>
                    <span className="mod-cell-title">{p.propertyType || 'Property'}</span>
                    {p.type && <StatusBadge status={p.type} className="ms-2" />}
                    <span className="mod-cell-sub">{formatNumber(p.views)} views</span>
                </div>
            ),
        },
        {
            key: 'location',
            header: 'Location',
            sortValue: (p) => propertyLocation(p),
            render: (p) => (
                <div>
                    {propertyLocation(p) || '—'}
                    {p.address && <span className="mod-cell-sub ga-truncate-1">{p.address}</span>}
                </div>
            ),
        },
        {
            key: 'owner',
            header: 'Owner ID',
            render: (p) => (p.user ? <span className="mod-id" title={p.user}>…{String(p.user).slice(-6)}</span> : '—'),
        },
        { key: 'price', header: 'Price', sortValue: (p) => p.price || 0, render: (p) => <span className="ga-price">{formatINR(p.price)}</span> },
        { key: 'status', header: 'Status', sortValue: (p) => (p.approved ? 1 : 0), render: (p) => <StatusBadge status={p.approved ? 'approved' : 'pending'} /> },
        { key: 'created', header: 'Listed', sortValue: (p) => new Date(p.createdAt).getTime() || 0, render: (p) => formatDate(p.createdAt) },
        {
            key: 'actions',
            header: 'Actions',
            className: 'text-md-end',
            render: (p) => (
                <div className="mod-actions">
                    <Link to={`/property/${p._id}`} className="btn btn-sm btn-outline-primary">
                        View
                    </Link>
                    {!p.approved && (
                        <button type="button" className="btn btn-sm btn-success" onClick={() => approvePost(p._id)} disabled={busyId === p._id}>
                            Approve
                        </button>
                    )}
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(p)} disabled={busyId === p._id}>
                        Delete
                    </button>
                </div>
            ),
        },
    ];

    const tabs = [
        { key: 'pending', label: 'Pending', count: pendingCount },
        { key: 'approved', label: 'Approved', count: approvedCount },
        { key: 'all', label: 'All', count: list.length },
    ];

    return (
        <div className="page-moderation ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Property moderation' }]}
                eyebrow="Staff"
                title="Property moderation"
                subtitle="Review new listings before they appear in the public marketplace."
            />

            {error ? (
                <ErrorState title="Couldn't load properties" onRetry={load} />
            ) : posts === null ? (
                <Loader label="Loading properties" />
            ) : (
                <>
                    <div className="ga-stats mod-stats">
                        <StatCard label="Total listings" value={formatNumber(list.length)} icon="fa-solid fa-layer-group" tone="info" />
                        <StatCard label="Approved" value={formatNumber(approvedCount)} icon="fa-solid fa-circle-check" tone="forest" />
                        <StatCard label="Awaiting review" value={formatNumber(pendingCount)} icon="fa-solid fa-hourglass-half" tone="gold" />
                    </div>

                    <div className="mod-controls">
                        <div className="ga-tabs" role="tablist" aria-label="Approval status">
                            {tabs.map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    role="tab"
                                    className="ga-tabs__tab"
                                    aria-selected={tab === t.key}
                                    onClick={() => {
                                        setTab(t.key);
                                        setPage(1);
                                    }}
                                >
                                    {t.label}
                                    <span className="ga-tabs__count">{t.count}</span>
                                </button>
                            ))}
                        </div>
                        <div className="ga-toolbar">
                            <SearchBar
                                id="mod-search"
                                value={query}
                                onSearch={(v) => {
                                    setQuery(v);
                                    setPage(1);
                                }}
                                placeholder="Search location, type or ID"
                                label="Search properties"
                            />
                            <label htmlFor="mod-type" className="ga-visually-hidden">
                                Property type
                            </label>
                            <select
                                id="mod-type"
                                className="form-select"
                                value={type}
                                onChange={(e) => {
                                    setType(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">All types</option>
                                {PROPERTY_TYPES.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <DataTable
                        caption="Properties"
                        columns={columns}
                        rows={paginate(rows, current, PER_PAGE)}
                        empty={
                            <EmptyState icon="fa-regular fa-circle-check" title={tab === 'pending' && !query && !type ? 'Nothing waiting for review' : 'No properties match'}>
                                {tab === 'pending' && !query && !type ? 'New listings will appear here for approval.' : 'Try another tab or search.'}
                            </EmptyState>
                        }
                    />
                    <Pagination page={current} totalPages={totalPages} onChange={setPage} label="Property pages" className="mt-4" />
                </>
            )}

            <ConfirmModal
                show={!!toDelete}
                title="Delete this property?"
                confirmLabel="Delete property"
                busy={!!toDelete && busyId === toDelete._id}
                onConfirm={deletePost}
                onCancel={() => setToDelete(null)}
            >
                {toDelete && (
                    <>
                        <strong>{toDelete.propertyType}</strong> in {propertyLocation(toDelete) || 'an unknown location'} will be removed permanently, along with
                        its photo. This can't be undone.
                    </>
                )}
            </ConfirmModal>
        </div>
    );
}
