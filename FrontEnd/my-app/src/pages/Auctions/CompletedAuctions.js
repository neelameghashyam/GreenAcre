import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from '../../config/axios';
import fileUrl from '../../utils/fileUrl';
import { AUCTION_CATEGORIES, auctionCategoryLabel } from '../../utils/labels';
import { formatDate, formatINR } from '../../utils/format';
import { CardGridSkeleton, EmptyState, ErrorState, PageHeader, Pagination, SearchBar, paginate } from '../../components/ui';
import '../../styles/pages/auctions.css';

const PER_PAGE = 12;
const norm = (s) => (s || '').toString().toLowerCase();

function ResultCard({ auction }) {
    const [imgFailed, setImgFailed] = useState(false);
    return (
        <article className="ga-card ca-result">
            <div className="ca-result__media">
                {auction.file && !imgFailed ? (
                    <img src={fileUrl(auction.file)} alt="" loading="lazy" onError={() => setImgFailed(true)} />
                ) : (
                    <span className="ga-media-placeholder">
                        <i className="fa-solid fa-gavel" aria-hidden="true" />
                    </span>
                )}
                <span className="ca-result__sold">
                    <i className="fa-solid fa-trophy" aria-hidden="true" /> Sold
                </span>
            </div>
            <div className="ca-result__body">
                <span className="ga-auc-card__category">{auctionCategoryLabel(auction.category)}</span>
                <h2 className="ca-result__title">
                    <Link to={`/auction/${auction._id}`}>{auction.title}</Link>
                </h2>
                <p className="ca-result__ended">Ended {formatDate(auction.endDate)}</p>
                <div className="ca-result__winner">
                    <div>
                        <span className="ca-result__label">Final bid</span>
                        <span className="ga-price ca-result__price">{formatINR(auction.finalBid)}</span>
                    </div>
                    <div className="ca-result__who">
                        <span className="ca-result__label">Winner</span>
                        <span className="ca-result__name">
                            <i className="fa-solid fa-medal" aria-hidden="true" /> {auction.bidderName}
                        </span>
                    </div>
                </div>
                <p className="ca-result__start">Starting bid {formatINR(auction.startBid)}</p>
            </div>
        </article>
    );
}

export default function CompletedAuctions() {
    const [auctions, setAuctions] = useState(null);
    const [error, setError] = useState(false);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [page, setPage] = useState(1);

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

    // Completed = end date has passed and a result (final bid and winner) is stored.
    const completed = useMemo(() => {
        const now = new Date();
        return (auctions || [])
            .filter((auction) => new Date(auction.endDate) < now && auction.finalBid && auction.bidderName)
            .sort((a, b) => new Date(b.endDate) - new Date(a.endDate));
    }, [auctions]);

    const rows = useMemo(() => {
        const q = norm(query).trim();
        return completed
            .filter((a) => !category || a.category === category)
            .filter((a) => !q || [a.title, a.description, a.bidderName].some((v) => norm(v).includes(q)));
    }, [completed, category, query]);

    const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
    const current = Math.min(page, totalPages);

    return (
        <div className="page-completed-auctions ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Auctions', to: '/auctions' }, { label: 'Completed' }]}
                eyebrow="Results"
                title="Completed Auctions"
                subtitle="Auctions that have closed, with their winning bids."
            />

            {completed.length > 0 && (
                <div className="ga-toolbar">
                    <SearchBar
                        id="ca-search"
                        value={query}
                        onSearch={(v) => {
                            setQuery(v);
                            setPage(1);
                        }}
                        placeholder="Search by title or winner"
                        label="Search completed auctions"
                    />
                    <label htmlFor="ca-category" className="ga-visually-hidden">
                        Category
                    </label>
                    <select
                        id="ca-category"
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
            )}

            {error ? (
                <ErrorState title="Couldn't load results" onRetry={load} />
            ) : auctions === null ? (
                <CardGridSkeleton count={3} className="ga-grid ga-grid--3" />
            ) : rows.length === 0 ? (
                <EmptyState
                    icon="fa-solid fa-trophy"
                    title={completed.length ? 'No results match' : 'No completed auctions yet'}
                    action={
                        !completed.length ? (
                            <Link to="/auctions" className="btn btn-primary">
                                See live auctions
                            </Link>
                        ) : null
                    }
                >
                    {completed.length ? 'Try another search or category.' : 'Results appear here once an auction closes and its winner is confirmed.'}
                </EmptyState>
            ) : (
                <>
                    <div className="ga-grid ga-grid--3">
                        {paginate(rows, current, PER_PAGE).map((a) => (
                            <ResultCard key={a._id} auction={a} />
                        ))}
                    </div>
                    <Pagination page={current} totalPages={totalPages} onChange={setPage} label="Result pages" className="mt-5" />
                </>
            )}
        </div>
    );
}
