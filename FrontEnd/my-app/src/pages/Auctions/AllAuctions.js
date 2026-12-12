import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from '../../config/axios';
import fileUrl from '../../utils/fileUrl';
import { AUCTION_CATEGORIES, auctionCategoryLabel } from '../../utils/labels';
import { auctionStatus, formatDate, formatINR, formatNumber } from '../../utils/format';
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

export default function AllAuctions() {
    const [auctions, setAuctions] = useState(null);
    const [error, setError] = useState(false);
    const [tab, setTab] = useState(null);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [page, setPage] = useState(1);
    const [busyId, setBusyId] = useState(null);
    const [toDelete, setToDelete] = useState(null);

    const load = useCallback(async () => {
        setError(false);
        setAuctions(null);
        try {
            const response = await axios.get('/api/auction/all', auth());
            const data = Array.isArray(response.data) ? response.data : [];
            setAuctions(data);
            setTab((t) => t || (data.some((a) => !a.approved) ? 'pending' : 'all'));
        } catch (err) {
            console.log(err);
            setError(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const approveAuction = async (id) => {
        setBusyId(id);
        try {
            await axios.put(`/api/auction/approve/${id}`, {}, auth());
            toast.success('Auction approved');
            setAuctions((list) => list.map((auction) => (auction._id === id ? { ...auction, approved: true } : auction)));
        } catch (err) {
            console.error('Error approving auction:', err.response ? err.response.data : err.message);
            toast.error('Failed to approve auction');
        } finally {
            setBusyId(null);
        }
    };

    const deleteAuction = async () => {
        const id = toDelete._id;
        setBusyId(id);
        try {
            await axios.delete(`/api/auction/delete/${id}`, auth());
            toast.success('Auction deleted');
            setAuctions((list) => list.filter((auction) => auction._id !== id));
            setToDelete(null);
        } catch (err) {
            console.error('Error deleting auction:', err.response ? err.response.data : err.message);
            toast.error('Failed to delete auction');
        } finally {
            setBusyId(null);
        }
    };

    const list = useMemo(() => auctions || [], [auctions]);
    const statusOf = (a) => auctionStatus(a);

    const counts = useMemo(() => {
        const c = { all: list.length, pending: 0, live: 0, upcoming: 0, ended: 0, finalized: 0 };
        list.forEach((a) => {
            c[auctionStatus(a)] += 1;
        });
        return c;
    }, [list]);

    const rows = useMemo(() => {
        const q = norm(query).trim();
        return list
            .filter((a) => tab === 'all' || !tab || auctionStatus(a) === tab)
            .filter((a) => !category || a.category === category)
            .filter((a) => !q || [a.title, a.description, a._id].some((v) => norm(v).includes(q)))
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }, [list, tab, category, query]);

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const current = Math.min(page, totalPages);

    const columns = [
        {
            key: 'thumb',
            header: 'Photo',
            render: (a) =>
                a.file ? (
                    <img className="mod-thumb" src={fileUrl(a.file)} alt="" loading="lazy" />
                ) : (
                    <span className="mod-thumb" aria-hidden="true">
                        <i className="fa-solid fa-gavel" />
                    </span>
                ),
        },
        {
            key: 'title',
            header: 'Auction',
            sortValue: (a) => norm(a.title),
            render: (a) => (
                <div>
                    <span className="mod-cell-title">{a.title}</span>
                    <span className="mod-cell-sub">{auctionCategoryLabel(a.category)}</span>
                </div>
            ),
        },
        {
            key: 'owner',
            header: 'Owner ID',
            render: (a) => (a.user ? <span className="mod-id" title={a.user}>…{String(a.user).slice(-6)}</span> : '—'),
        },
        { key: 'startBid', header: 'Start bid', sortValue: (a) => a.startBid || 0, render: (a) => <span className="ga-price">{formatINR(a.startBid)}</span> },
        {
            key: 'window',
            header: 'Bidding window',
            sortValue: (a) => new Date(a.startDate).getTime() || 0,
            render: (a) => (
                <div>
                    {formatDate(a.startDate)}
                    <span className="mod-cell-sub">to {formatDate(a.endDate)}</span>
                </div>
            ),
        },
        {
            key: 'status',
            header: 'Status',
            sortValue: (a) => statusOf(a),
            render: (a) => (
                <div>
                    <StatusBadge status={statusOf(a)} />
                    {statusOf(a) === 'finalized' && <span className="mod-cell-sub">{formatINR(a.finalBid)} · {a.bidderName}</span>}
                </div>
            ),
        },
        {
            key: 'actions',
            header: 'Actions',
            className: 'text-md-end',
            render: (a) => (
                <div className="mod-actions">
                    <Link to={`/auction/${a._id}`} className="btn btn-sm btn-outline-primary">
                        View
                    </Link>
                    {!a.approved && (
                        <button type="button" className="btn btn-sm btn-success" onClick={() => approveAuction(a._id)} disabled={busyId === a._id}>
                            Approve
                        </button>
                    )}
                    {statusOf(a) === 'ended' && (
                        <Link to={`/auction-calculation/${a._id}`} className="btn btn-sm btn-gold">
                            Result
                        </Link>
                    )}
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(a)} disabled={busyId === a._id}>
                        Delete
                    </button>
                </div>
            ),
        },
    ];

    const tabs = [
        { key: 'pending', label: 'Pending approval' },
        { key: 'live', label: 'Live' },
        { key: 'upcoming', label: 'Upcoming' },
        { key: 'ended', label: 'Awaiting result' },
        { key: 'finalized', label: 'Finalized' },
        { key: 'all', label: 'All' },
    ];

    return (
        <div className="page-moderation ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Auction moderation' }]}
                eyebrow="Staff"
                title="Auction moderation"
                subtitle="Approve new auctions, keep an eye on live ones and record results."
                actions={
                    <Link to="/results-calculation-auctions" className="btn btn-outline-primary">
                        Results to calculate
                        {counts.ended > 0 && <span className="badge bg-warning text-dark ms-2">{counts.ended}</span>}
                    </Link>
                }
            />

            {error ? (
                <ErrorState title="Couldn't load auctions" onRetry={load} />
            ) : auctions === null ? (
                <Loader label="Loading auctions" />
            ) : (
                <>
                    <div className="ga-stats mod-stats">
                        <StatCard label="Total" value={formatNumber(counts.all)} icon="fa-solid fa-layer-group" tone="info" />
                        <StatCard label="Pending approval" value={formatNumber(counts.pending)} icon="fa-solid fa-hourglass-half" tone="gold" />
                        <StatCard label="Live" value={formatNumber(counts.live)} icon="fa-solid fa-bolt" tone="forest" />
                        <StatCard label="Upcoming" value={formatNumber(counts.upcoming)} icon="fa-regular fa-calendar" tone="neutral" />
                        <StatCard label="Awaiting result" value={formatNumber(counts.ended)} icon="fa-solid fa-flag-checkered" tone="danger" />
                        <StatCard label="Finalized" value={formatNumber(counts.finalized)} icon="fa-solid fa-trophy" tone="forest" />
                    </div>

                    <div className="ga-tabs mb-3" role="tablist" aria-label="Auction status">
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
                                <span className="ga-tabs__count">{counts[t.key]}</span>
                            </button>
                        ))}
                    </div>

                    <div className="ga-toolbar">
                        <SearchBar
                            id="aa-search"
                            value={query}
                            onSearch={(v) => {
                                setQuery(v);
                                setPage(1);
                            }}
                            placeholder="Search title, description or ID"
                            label="Search auctions"
                        />
                        <label htmlFor="aa-category" className="ga-visually-hidden">
                            Category
                        </label>
                        <select
                            id="aa-category"
                            className="form-select"
                            value={category}
                            onChange={(e) => {
                                setCategory(e.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">All categories</option>
                            {Object.entries(AUCTION_CATEGORIES).map(([v, l]) => (
                                <option key={v} value={v}>
                                    {l}
                                </option>
                            ))}
                        </select>
                    </div>

                    <DataTable
                        caption="Auctions"
                        columns={columns}
                        rows={paginate(rows, current, PER_PAGE)}
                        empty={
                            <EmptyState icon="fa-regular fa-circle-check" title={tab === 'pending' && !query && !category ? 'Nothing waiting for approval' : 'No auctions match'}>
                                {tab === 'pending' && !query && !category ? 'New auctions will appear here for review.' : 'Try another tab or search.'}
                            </EmptyState>
                        }
                    />
                    <Pagination page={current} totalPages={totalPages} onChange={setPage} label="Auction pages" className="mt-4" />
                </>
            )}

            <ConfirmModal
                show={!!toDelete}
                title="Delete this auction?"
                confirmLabel="Delete auction"
                busy={!!toDelete && busyId === toDelete._id}
                onConfirm={deleteAuction}
                onCancel={() => setToDelete(null)}
            >
                {toDelete && (
                    <>
                        <strong>{toDelete.title}</strong> and all of its bids will be removed permanently. This can't be undone.
                    </>
                )}
            </ConfirmModal>
        </div>
    );
}
