import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from '../../config/axios';
import { coverOf } from '../../utils/images';
import { auctionCategoryLabel } from '../../utils/labels';
import { formatDate, formatINR } from '../../utils/format';
import { DataTable, EmptyState, ErrorState, Loader, PageHeader, Photo } from '../../components/ui';
import '../../styles/pages/properties.css';

const daysSince = (date) => Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86400000));

export default function AuctionsResults() {
    const [auctions, setAuctions] = useState(null);
    const [error, setError] = useState(false);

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

    // Ended auctions that don't have a result (final bid and winner) yet.
    const pending = useMemo(() => {
        const now = new Date();
        return (auctions || [])
            .filter((auction) => new Date(auction.endDate) < now && (!auction.finalBid || !auction.bidderName))
            .sort((a, b) => new Date(a.endDate) - new Date(b.endDate));
    }, [auctions]);

    const columns = [
        {
            key: 'auction',
            header: 'Auction',
            sortValue: (a) => a.title || '',
            render: (a) => (
                <div className="d-flex align-items-center gap-3">
                    <Photo
                        src={coverOf(a)}
                        className="mod-thumb"
                        fallback={
                            <span className="mod-thumb" aria-hidden="true">
                                <i className="fa-solid fa-gavel" />
                            </span>
                        }
                    />
                    <div>
                        <span className="mod-cell-title">{a.title}</span>
                        <span className="mod-cell-sub">{auctionCategoryLabel(a.category)}</span>
                    </div>
                </div>
            ),
        },
        { key: 'ended', header: 'Ended on', sortValue: (a) => new Date(a.endDate).getTime(), render: (a) => formatDate(a.endDate) },
        {
            key: 'waiting',
            header: 'Waiting',
            sortValue: (a) => daysSince(a.endDate),
            render: (a) => {
                const d = daysSince(a.endDate);
                return d === 0 ? 'Today' : `${d} ${d === 1 ? 'day' : 'days'}`;
            },
        },
        { key: 'startBid', header: 'Start bid', sortValue: (a) => a.startBid || 0, render: (a) => formatINR(a.startBid) },
        {
            key: 'action',
            header: 'Action',
            className: 'text-md-end',
            render: (a) => (
                <Link to={`/auction-calculation/${a._id}`} className="btn btn-sm btn-primary">
                    Calculate result
                </Link>
            ),
        },
    ];

    return (
        <div className="page-moderation ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Auction moderation', to: '/all-auctions' }, { label: 'Results to calculate' }]}
                title={
                    <>
                        Results to calculate
                        {auctions && pending.length > 0 && <span className="badge bg-warning text-dark ms-3 align-middle fs-6">{pending.length}</span>}
                    </>
                }
                subtitle="These auctions have ended but no winner has been recorded. Calculating a result picks the highest valid bid and emails the winner."
            />

            {error ? (
                <ErrorState title="Couldn't load auctions" onRetry={load} />
            ) : auctions === null ? (
                <Loader label="Loading auctions" />
            ) : (
                <DataTable
                    caption="Ended auctions without a result"
                    columns={columns}
                    rows={pending}
                    empty={
                        <EmptyState
                            icon="fa-regular fa-circle-check"
                            title="All ended auctions have results"
                            action={
                                <Link to="/all-auctions" className="btn btn-outline-primary">
                                    Back to auction moderation
                                </Link>
                            }
                        >
                            New auctions will appear here once their bidding window closes.
                        </EmptyState>
                    }
                />
            )}
        </div>
    );
}
