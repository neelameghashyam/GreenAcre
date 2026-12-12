import { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axios from '../../config/axios';
import AuthContext from '../../context/AuthContext';
import SubscriptionModal from '../../components/SubscriptionModal';
import { AUCTION_CATEGORIES } from '../../utils/labels';
import { auctionStatus } from '../../utils/format';
import { AuctionCard, CardGridSkeleton, EmptyState, ErrorState, PageHeader, Pagination, SearchBar, paginate, useNow } from '../../components/ui';
import '../../styles/pages/auctions.css';

const PER_PAGE = 12;
const norm = (s) => (s || '').toString().toLowerCase();

const SORTS = {
    ending: { label: 'Ending soonest', fn: (a, b) => new Date(a.endDate) - new Date(b.endDate) },
    starting: { label: 'Starting soonest', fn: (a, b) => new Date(a.startDate) - new Date(b.startDate) },
    newest: { label: 'Newest first', fn: (a, b) => new Date(b.createdAt) - new Date(a.createdAt) },
    lowest: { label: 'Lowest starting bid', fn: (a, b) => (a.startBid || 0) - (b.startBid || 0) },
};

export default function AuctionList() {
    const { state } = useContext(AuthContext);
    const [auctions, setAuctions] = useState(null); // null = loading
    const [error, setError] = useState(false);
    const [subscribed, setSubscribed] = useState(null); // null = unknown / not logged in
    const [showModal, setShowModal] = useState(false);
    const [tab, setTab] = useState('live');
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [sort, setSort] = useState('ending');
    const [page, setPage] = useState(1);
    // Re-evaluate live/upcoming once a minute so auctions move tabs as they start.
    const minute = Math.floor(useNow() / 60000);

    const load = useCallback(async () => {
        setError(false);
        setAuctions(null);
        try {
            const response = await axios.get('/api/auction/all');
            setAuctions(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            console.log(err);
            setError(true);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // Payment status decides whether to show the subscribe banner.
    useEffect(() => {
        const fetchPayment = async () => {
            try {
                const response = await axios.get('/api/payment/my-status', {
                    headers: { Authorization: localStorage.getItem('token') },
                });
                setSubscribed(response.data.paymentStatus === 'success');
            } catch (err) {
                console.error('Error fetching payment:', err);
                setSubscribed(false);
            }
        };
        if (state.user) {
            fetchPayment();
        } else {
            setSubscribed(null);
        }
    }, [state.user]);

    // Same set as before (approved and not yet ended), split by whether bidding has started.
    const { live, upcoming } = useMemo(() => {
        const now = minute * 60000 || Date.now();
        const open = (auctions || []).filter((a) => a.approved && new Date(a.endDate) > new Date());
        return {
            live: open.filter((a) => auctionStatus(a, now) !== 'upcoming'),
            upcoming: open.filter((a) => auctionStatus(a, now) === 'upcoming'),
        };
    }, [auctions, minute]);

    const rows = useMemo(() => {
        const q = norm(query).trim();
        return (tab === 'live' ? live : upcoming)
            .filter((a) => !category || a.category === category)
            .filter((a) => !q || [a.title, a.description].some((v) => norm(v).includes(q)))
            .sort(SORTS[sort].fn);
    }, [tab, live, upcoming, category, query, sort]);

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const current = Math.min(page, totalPages);
    const resetPage = () => setPage(1);

    const isBidder = state.user && state.user.role !== 'admin' && state.user.role !== 'moderator';

    const tabs = [
        { key: 'live', label: 'Live now', count: live.length },
        { key: 'upcoming', label: 'Upcoming', count: upcoming.length },
    ];

    return (
        <div className="page-auctions ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Auctions' }]}
                eyebrow="Auctions"
                title="Active Auctions"
                subtitle="Land, farm machinery and livestock sold to the highest bidder. Every auction is approved by our team before it opens."
            />

            {isBidder && subscribed === false && (
                <div className="auc-banner" role="region" aria-label="Subscription">
                    <span className="auc-banner__icon" aria-hidden="true">
                        <i className="fa-solid fa-gavel" />
                    </span>
                    <div className="auc-banner__text">
                        <strong>Subscribe to start bidding</strong>
                        <span>A one-time subscription lets you bid on any auction and see sellers' contact details.</span>
                    </div>
                    <button type="button" className="btn btn-gold" onClick={() => setShowModal(true)}>
                        Subscribe
                    </button>
                </div>
            )}

            <div className="auc-controls">
                <div className="ga-tabs" role="tablist" aria-label="Auction status">
                    {tabs.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            role="tab"
                            className="ga-tabs__tab"
                            aria-selected={tab === t.key}
                            onClick={() => {
                                setTab(t.key);
                                resetPage();
                            }}
                        >
                            {t.key === 'live' && <span className="auc-live-dot" aria-hidden="true" />}
                            {t.label}
                            {auctions && <span className="ga-tabs__count">{t.count}</span>}
                        </button>
                    ))}
                </div>
                <div className="ga-toolbar">
                    <SearchBar
                        id="auc-search"
                        value={query}
                        onSearch={(v) => {
                            setQuery(v);
                            resetPage();
                        }}
                        placeholder="Search auctions"
                        label="Search auctions"
                    />
                    <label htmlFor="auc-category" className="ga-visually-hidden">
                        Category
                    </label>
                    <select
                        id="auc-category"
                        className="form-select"
                        value={category}
                        onChange={(e) => {
                            setCategory(e.target.value);
                            resetPage();
                        }}
                    >
                        <option value="">All categories</option>
                        {Object.entries(AUCTION_CATEGORIES).map(([v, l]) => (
                            <option key={v} value={v}>
                                {l}
                            </option>
                        ))}
                    </select>
                    <label htmlFor="auc-sort" className="ga-visually-hidden">
                        Sort by
                    </label>
                    <select id="auc-sort" className="form-select" value={sort} onChange={(e) => setSort(e.target.value)}>
                        {Object.entries(SORTS).map(([k, s]) => (
                            <option key={k} value={k}>
                                {s.label}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {error ? (
                <ErrorState title="Couldn't load auctions" onRetry={load} />
            ) : auctions === null ? (
                <CardGridSkeleton count={6} className="ga-grid ga-grid--3" />
            ) : rows.length === 0 ? (
                <EmptyState
                    icon="fa-solid fa-gavel"
                    title={
                        query || category ? 'No auctions match' : tab === 'live' ? 'No live auctions right now' : 'No upcoming auctions scheduled'
                    }
                    action={
                        !query && !category && tab === 'live' && upcoming.length > 0 ? (
                            <button type="button" className="btn btn-primary" onClick={() => setTab('upcoming')}>
                                See {upcoming.length} upcoming
                            </button>
                        ) : query || category ? (
                            <button
                                type="button"
                                className="btn btn-outline-primary"
                                onClick={() => {
                                    setQuery('');
                                    setCategory('');
                                }}
                            >
                                Clear filters
                            </button>
                        ) : null
                    }
                >
                    {query || category ? 'Try another search or category.' : 'New auctions appear here once they are approved.'}
                </EmptyState>
            ) : (
                <>
                    <div className="ga-grid ga-grid--3">
                        {paginate(rows, current, PER_PAGE).map((a) => (
                            <AuctionCard key={a._id} auction={a} />
                        ))}
                    </div>
                    <Pagination page={current} totalPages={totalPages} onChange={setPage} label="Auction pages" className="mt-5" />
                </>
            )}

            <SubscriptionModal show={showModal} onHide={() => setShowModal(false)} />
        </div>
    );
}
