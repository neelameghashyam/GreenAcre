import { useState, useEffect, useContext } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import axios from '../../config/axios';
import { toast } from 'react-toastify';
import AuthContext from '../../context/AuthContext';
import SubscriptionModal from '../../components/SubscriptionModal';
import fileUrl from '../../utils/fileUrl';
import { auctionCategoryLabel } from '../../utils/labels';
import { auctionStatus, formatDate, formatDateTime, formatINR } from '../../utils/format';
import { Avatar, Countdown, EmptyState, ErrorState, Skeleton, StatusBadge, useNow } from '../../components/ui';
import '../../styles/pages/auctions.css';

export default function AuctionDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [auction, setAuction] = useState(null);
    const [loadError, setLoadError] = useState(null); // 'notfound' | 'failed'
    const [reloadKey, setReloadKey] = useState(0);
    const [ownerDetails, setOwnerDetails] = useState(null);
    const [bidForm, setBidForm] = useState(false);
    const [bidAmount, setBidAmount] = useState('');
    const [submittingBid, setSubmittingBid] = useState(false);
    const [previousBids, setPreviousBids] = useState([]);
    const [highestBid, setHighestBid] = useState(0);
    const [totalBids, setTotalBids] = useState(null);
    const [payment, setPayment] = useState({});
    const [showModal, setShowModal] = useState(false);
    const [imgFailed, setImgFailed] = useState(false);
    const now = useNow();

    const { state } = useContext(AuthContext);

    // Auction details
    useEffect(() => {
        let cancelled = false;
        const fetchAuction = async () => {
            setLoadError(null);
            try {
                const response = await axios.get(`/api/auction/get/${id}`);
                if (cancelled) return;
                if (!response.data) setLoadError('notfound');
                setAuction(response.data);
            } catch (err) {
                if (cancelled) return;
                console.error('Error fetching auction:', err);
                const status = err.response?.status;
                if (status === 404 || status === 400) {
                    setLoadError('notfound');
                } else {
                    setLoadError('failed');
                    toast.error('Error fetching auction details');
                }
            }
        };
        fetchAuction();
        return () => {
            cancelled = true;
        };
    }, [id, reloadKey]);

    // Payment status
    useEffect(() => {
        const fetchPayment = async () => {
            try {
                const response = await axios.get('/api/payment/my-status', {
                    headers: { Authorization: localStorage.getItem('token') },
                });
                setPayment(response.data);
            } catch (err) {
                console.error('Error fetching payment:', err);
            }
        };
        if (state.user) {
            fetchPayment();
        }
    }, [state.user]);

    // All bids: the highest one, and this user's own bids. Re-runs after a bid (bidForm toggles).
    useEffect(() => {
        const fetchBids = async () => {
            try {
                if (state.user) {
                    const response = await axios.get(`/api/bidder/get-all-of-auction/${id}`, {
                        headers: { Authorization: localStorage.getItem('token') },
                    });
                    const bidsForAuction = response.data;
                    const highest = bidsForAuction.length > 0 ? Math.max(...bidsForAuction.map((bid) => bid.bid)) : 0;
                    setHighestBid(highest);
                    setTotalBids(bidsForAuction.length);
                    const userBids = bidsForAuction.filter((bid) => bid.user === state.user._id);
                    setPreviousBids(userBids);
                }
            } catch (err) {
                console.error('Error fetching previous bids:', err);
            }
        };
        fetchBids();
    }, [bidForm, id, state.user]);

    const handleView = async () => {
        try {
            if (state.user && payment.paymentStatus === 'success') {
                const response = await axios.get(`/api/user/${auction.user}`, {
                    headers: { Authorization: localStorage.getItem('token') },
                });
                setOwnerDetails(response.data);
            } else if (!state.user) {
                navigate('/login');
            } else {
                setShowModal(true);
            }
        } catch (err) {
            console.error('Error fetching owner details:', err);
            toast.error("Couldn't load the seller's details");
        }
    };

    const handleBid = () => {
        if (payment.paymentStatus === 'success') {
            setBidForm(true);
        } else {
            setShowModal(true);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submittingBid) return;
        setSubmittingBid(true);
        try {
            const formData = {
                auction: auction._id,
                bid: bidAmount,
            };
            await axios.post('/api/bidder/create', formData, {
                headers: { Authorization: localStorage.getItem('token') },
            });
            toast.success('Successfully placed bid', { autoClose: 1000 });
            setBidAmount('');
            setBidForm(false);
        } catch (err) {
            console.error('Error submitting bid:', err);
            const data = err.response?.data;
            toast.error(data?.errors?.[0]?.msg || data?.error || 'Could not place bid', { autoClose: 2500 });
        } finally {
            setSubmittingBid(false);
        }
    };

    if (loadError === 'notfound') {
        return (
            <div className="ga-container ga-page">
                <EmptyState
                    icon="fa-solid fa-gavel"
                    title="Auction not found"
                    titleAs="h1"
                    action={
                        <Link to="/auctions" className="btn btn-primary">
                            Browse auctions
                        </Link>
                    }
                >
                    This auction may have been removed or the link is incorrect.
                </EmptyState>
            </div>
        );
    }
    if (loadError) {
        return (
            <div className="ga-container ga-page">
                <ErrorState
                    title="Couldn't load this auction"
                    titleAs="h1"
                    onRetry={() => setReloadKey((k) => k + 1)}
                    action={
                        <Link to="/auctions" className="btn btn-outline-primary">
                            Back to auctions
                        </Link>
                    }
                />
            </div>
        );
    }
    if (!auction) {
        return (
            <div className="ga-container ga-page" aria-busy="true" aria-label="Loading auction">
                <Skeleton width="30%" height="0.9rem" className="mb-3" />
                <Skeleton width="60%" height="2.4rem" className="mb-5" />
                <div className="ad-layout">
                    <Skeleton height="auto" className="ad-media-skeleton" radius="var(--r-xl)" />
                    <Skeleton height="320px" radius="var(--r-lg)" />
                </div>
            </div>
        );
    }

    const status = auctionStatus(auction, now);
    const isStaff = state.user && (state.user.role === 'admin' || state.user.role === 'moderator');
    const isOwner = state.user && String(auction.user) === String(state.user._id);
    const canBid = state.user && !isStaff;
    const subscribed = payment.paymentStatus === 'success';
    const minimum = Math.max(Number(auction.startBid) || 0, highestBid || 0);
    const hasImage = auction.file && !imgFailed;
    const sortedBids = [...previousBids].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const notLiveReason =
        status === 'upcoming'
            ? `Bidding opens ${formatDateTime(auction.startDate)}.`
            : status === 'ended' || status === 'finalized'
            ? 'Bidding has closed for this auction.'
            : status === 'pending'
            ? 'This auction is waiting for approval.'
            : '';

    return (
        <div className="page-auction-details ga-container ga-page">
            <nav aria-label="Breadcrumb">
                <ol className="ga-breadcrumb">
                    <li>
                        <Link to="/auctions">Auctions</Link>
                    </li>
                    <li>
                        <span aria-current="page">{auction.title}</span>
                    </li>
                </ol>
            </nav>

            <header className="ad-header">
                <div className="ad-header__badges">
                    <StatusBadge status={status} />
                    <span className="ad-chip">
                        <i className="fa-solid fa-tag" aria-hidden="true" /> {auctionCategoryLabel(auction.category)}
                    </span>
                </div>
                <h1 className="ad-header__title">{auction.title}</h1>
            </header>

            <div className="ad-layout">
                <div className="ad-media">
                    {hasImage ? (
                        <img src={fileUrl(auction.file)} alt={auction.title} onError={() => setImgFailed(true)} />
                    ) : (
                        <div className="ad-media__placeholder">
                            <i className="fa-solid fa-gavel" aria-hidden="true" />
                            <span>No photo provided</span>
                        </div>
                    )}
                </div>

                <aside className="ad-aside" aria-label="Bidding">
                    <div className="ad-aside__inner">
                        <section className="ga-card ad-panel">
                            {status === 'finalized' ? (
                                <div className="ad-result">
                                    <span className="ad-result__icon" aria-hidden="true">
                                        <i className="fa-solid fa-trophy" />
                                    </span>
                                    <span className="ad-panel__label">Auction result</span>
                                    <span className="ga-price ad-panel__price">{formatINR(auction.finalBid)}</span>
                                    <span className="ad-result__winner">
                                        Won by <strong>{auction.bidderName}</strong>
                                    </span>
                                </div>
                            ) : (
                                <>
                                    {status === 'live' && <Countdown to={auction.endDate} prefix="Ends in" size="lg" className="ad-panel__countdown" />}
                                    {status === 'upcoming' && (
                                        <Countdown to={auction.startDate} prefix="Starts in" size="lg" doneLabel="Starting now" className="ad-panel__countdown" />
                                    )}
                                    {(status === 'ended' || status === 'pending') && (
                                        <p className="ad-panel__closed">
                                            <i className="fa-regular fa-calendar me-2" aria-hidden="true" />
                                            {status === 'ended' ? `Ended ${formatDateTime(auction.endDate)}` : 'Awaiting approval'}
                                        </p>
                                    )}

                                    <dl className="ad-panel__prices">
                                        <div>
                                            <dt>Current highest bid</dt>
                                            <dd className="ga-price ad-panel__price">
                                                {!state.user ? (
                                                    <span className="ad-panel__muted">Log in to see bids</span>
                                                ) : highestBid > 0 ? (
                                                    formatINR(highestBid)
                                                ) : (
                                                    <span className="ad-panel__muted">No bids yet</span>
                                                )}
                                            </dd>
                                            {totalBids > 0 && (
                                                <span className="ad-panel__count">
                                                    {totalBids} {totalBids === 1 ? 'bid' : 'bids'} placed
                                                </span>
                                            )}
                                        </div>
                                        <div>
                                            <dt>Starting bid</dt>
                                            <dd className="ga-price">{formatINR(auction.startBid)}</dd>
                                        </div>
                                    </dl>
                                </>
                            )}

                            {canBid && status !== 'finalized' && (
                                <div className="ad-panel__bid">
                                    {subscribed ? (
                                        <p className="ad-sub-chip">
                                            <i className="fa-solid fa-circle-check" aria-hidden="true" /> Subscribed: you can bid
                                        </p>
                                    ) : (
                                        <p className="ad-panel__hint">
                                            <i className="fa-solid fa-lock me-1" aria-hidden="true" /> A one-time subscription is needed to bid.{' '}
                                            <button type="button" className="btn btn-link p-0 align-baseline" onClick={() => setShowModal(true)}>
                                                Subscribe
                                            </button>
                                        </p>
                                    )}

                                    {isOwner ? (
                                        <p className="ad-panel__hint">You created this auction, so you can't bid on it.</p>
                                    ) : status !== 'live' ? (
                                        <p className="ad-panel__hint">{notLiveReason}</p>
                                    ) : !bidForm ? (
                                        <button type="button" className="btn btn-success btn-lg w-100" onClick={handleBid}>
                                            <i className="fa-solid fa-gavel me-2" aria-hidden="true" />
                                            Place a Bid
                                        </button>
                                    ) : (
                                        <form onSubmit={handleSubmit} className="ad-bid-form" noValidate={false}>
                                            <label htmlFor="ad-bid" className="form-label">
                                                Your bid
                                            </label>
                                            <div className="input-group input-group-lg">
                                                <span className="input-group-text">₹</span>
                                                <input
                                                    id="ad-bid"
                                                    type="number"
                                                    className="form-control"
                                                    placeholder="Enter bid amount"
                                                    value={bidAmount}
                                                    onChange={(e) => setBidAmount(e.target.value)}
                                                    aria-describedby="ad-bid-hint"
                                                    inputMode="numeric"
                                                    required
                                                />
                                            </div>
                                            <p id="ad-bid-hint" className="ad-panel__hint mt-2">
                                                Bids must be above {formatINR(minimum)}.
                                                {bidAmount && Number(bidAmount) > 0 && <> You're bidding {formatINR(bidAmount)}.</>}
                                            </p>
                                            <div className="d-flex gap-2">
                                                <button className="btn btn-primary flex-grow-1" type="submit" disabled={submittingBid}>
                                                    {submittingBid && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                                                    Submit Bid
                                                </button>
                                                <button type="button" className="btn btn-outline-secondary" onClick={() => setBidForm(false)} disabled={submittingBid}>
                                                    Cancel
                                                </button>
                                            </div>
                                        </form>
                                    )}
                                </div>
                            )}

                            {!state.user && (
                                <Link to="/login" className="btn btn-primary w-100 mt-3">
                                    Log in to bid
                                </Link>
                            )}
                        </section>

                        {state.isLoggedIn && state.user?.role === 'user' && (
                            <section className="ga-card ad-mybids" aria-labelledby="ad-mybids-title">
                                <h2 id="ad-mybids-title" className="ad-card-title">
                                    Your Previous Bids
                                </h2>
                                {sortedBids.length > 0 ? (
                                    <table className="table ad-mybids__table mb-0">
                                        <thead>
                                            <tr>
                                                <th scope="col">Amount</th>
                                                <th scope="col">Placed</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {sortedBids.map((bid) => (
                                                <tr key={bid._id}>
                                                    <td>
                                                        <span className="ga-price">{formatINR(bid.bid)}</span>
                                                        {bid.bid === highestBid && <span className="badge ad-top-badge ms-2">Highest</span>}
                                                    </td>
                                                    <td className="text-muted">{formatDateTime(bid.createdAt)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                ) : (
                                    <p className="ad-panel__muted mb-0">No previous bids for this auction.</p>
                                )}
                            </section>
                        )}
                    </div>
                </aside>

                <div className="ad-main">
                    {auction.description && (
                        <section className="ad-section" aria-labelledby="ad-desc-title">
                            <h2 id="ad-desc-title" className="ad-section__title">
                                About this auction
                            </h2>
                            <p className="ga-pre-line ad-desc">{auction.description}</p>
                        </section>
                    )}

                    <section className="ad-section" aria-labelledby="ad-facts-title">
                        <h2 id="ad-facts-title" className="ad-section__title">
                            Auction details
                        </h2>
                        <dl className="ad-facts">
                            <div className="ad-fact">
                                <dt>Bidding opens</dt>
                                <dd>{formatDateTime(auction.startDate)}</dd>
                            </div>
                            <div className="ad-fact">
                                <dt>Bidding closes</dt>
                                <dd>{formatDateTime(auction.endDate)}</dd>
                            </div>
                            <div className="ad-fact">
                                <dt>Starting bid</dt>
                                <dd>{formatINR(auction.startBid)}</dd>
                            </div>
                            <div className="ad-fact">
                                <dt>Category</dt>
                                <dd>{auctionCategoryLabel(auction.category)}</dd>
                            </div>
                            <div className="ad-fact">
                                <dt>Listed on</dt>
                                <dd>{formatDate(auction.createdAt)}</dd>
                            </div>
                        </dl>
                    </section>

                    <section className="ad-section" aria-labelledby="ad-owner-title">
                        <h2 id="ad-owner-title" className="ad-section__title">
                            Seller
                        </h2>
                        <div className="ga-card ad-owner">
                            {ownerDetails ? (
                                <div className="ad-owner__info">
                                    <Avatar name={ownerDetails.name} size={48} />
                                    <div className="ad-owner__text">
                                        <span className="ad-owner__name">{ownerDetails.name}</span>
                                        <a href={`mailto:${ownerDetails.email}`}>{ownerDetails.email}</a>
                                        {ownerDetails.phone && <a href={`tel:+91${ownerDetails.phone}`}>+91-{ownerDetails.phone}</a>}
                                    </div>
                                </div>
                            ) : (
                                <div className="ad-owner__locked">
                                    <p className="mb-0">
                                        <i className="fa-solid fa-user-lock me-2" aria-hidden="true" />
                                        Subscribers can see the seller's name, email and phone number.
                                    </p>
                                    <button type="button" className="btn btn-outline-primary" onClick={handleView}>
                                        View Owner Details
                                    </button>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </div>

            <SubscriptionModal show={showModal} onHide={() => setShowModal(false)} />
        </div>
    );
}
