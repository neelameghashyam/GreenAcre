import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import axios from '../../config/axios';
import fileUrl from '../../utils/fileUrl';
import { auctionCategoryLabel } from '../../utils/labels';
import { formatDate, formatINR } from '../../utils/format';
import { ErrorState, Loader, PageHeader } from '../../components/ui';
import '../../styles/pages/auctions.css';

export default function AuctionResCalculation() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [auction, setAuction] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [finalBid, setFinalBid] = useState(null);
    const [bidderName, setBidderName] = useState('');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const fetchAuction = async () => {
            try {
                const response = await axios.get(`/api/auction/get/${id}`);
                setAuction(response.data);
                // Already finalized: show the stored result.
                if (response.data.finalBid > 0) {
                    setFinalBid({ bid: response.data.finalBid });
                    setBidderName(response.data.bidderName);
                }
            } catch (err) {
                console.log(err);
                setLoadError(true);
            }
        };
        fetchAuction();
    }, [id]);

    // The server picks the highest bid, saves the result and emails the winner.
    const handleClick = async () => {
        setBusy(true);
        try {
            setError(null);
            const response = await axios.put(`/api/auction/final-bid/${id}`);
            setFinalBid(response.data.winningBid);
            setBidderName(response.data.auction.bidderName);
            const who = response.data.auction.bidderName;
            if (response.data.emailSent) toast.success(`Result saved. ${who} has been emailed.`);
            else toast.warn(`Result saved for ${who}, but the email could not be sent.`);
            navigate('/all-auctions');
        } catch (err) {
            console.log(err);
            const data = err.response?.data;
            if (err.response?.status === 409 && data?.auction) {
                // Someone already finalized it: show the stored result.
                setFinalBid({ bid: data.auction.finalBid });
                setBidderName(data.auction.bidderName);
            }
            setError(data?.message || data?.error || 'Error calculating the results. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    if (loadError) {
        return (
            <div className="ga-container ga-page">
                <ErrorState
                    title="Couldn't load this auction"
                    titleAs="h1"
                    action={
                        <Link to="/results-calculation-auctions" className="btn btn-outline-primary">
                            Back to results
                        </Link>
                    }
                />
            </div>
        );
    }
    if (!auction) return <Loader label="Loading auction" className="ga-page" />;

    const ended = new Date(auction.endDate) < new Date();
    const finalized = finalBid && bidderName;

    return (
        <div className="page-calc ga-container ga-page">
            <PageHeader
                breadcrumb={[
                    { label: 'Auction moderation', to: '/all-auctions' },
                    { label: 'Results to calculate', to: '/results-calculation-auctions' },
                    { label: auction.title },
                ]}
                eyebrow="Auction result"
                title={auction.title}
            />

            <div className="calc-layout">
                <section className="ga-card calc-summary" aria-label="Auction summary">
                    {auction.file && <img src={fileUrl(auction.file)} alt="" className="calc-summary__img" />}
                    <div className="calc-summary__body">
                        <dl className="calc-facts">
                            <div>
                                <dt>Category</dt>
                                <dd>{auctionCategoryLabel(auction.category)}</dd>
                            </div>
                            <div>
                                <dt>Bidding window</dt>
                                <dd>
                                    {formatDate(auction.startDate)} – {formatDate(auction.endDate)}
                                </dd>
                            </div>
                            <div>
                                <dt>Starting bid</dt>
                                <dd>{formatINR(auction.startBid)}</dd>
                            </div>
                        </dl>
                        {auction.description && <p className="calc-summary__desc ga-truncate-3">{auction.description}</p>}
                    </div>
                </section>

                <section className="ga-card calc-panel" aria-live="polite">
                    {finalized ? (
                        <div className="calc-result">
                            <span className="calc-result__icon" aria-hidden="true">
                                <i className="fa-solid fa-trophy" />
                            </span>
                            <h2 className="calc-result__title">Highest Bid</h2>
                            <p className="ga-price calc-result__amount">{formatINR(finalBid.bid)}</p>
                            <p className="calc-result__winner">
                                Winner: <strong>{bidderName}</strong>
                            </p>
                            {finalBid.paid !== undefined && <p className="calc-result__meta">Paid: {finalBid.paid ? 'Yes' : 'No'}</p>}
                            <Link to="/all-auctions" className="btn btn-outline-primary mt-3">
                                Back to auction moderation
                            </Link>
                        </div>
                    ) : (
                        <div className="calc-action">
                            <h2 className="calc-action__title">Calculate the winner</h2>
                            <p className="calc-action__text">
                                The server picks the highest bid above the starting bid, saves the result and emails the winner their certificate. This can only be done once.
                            </p>
                            {!ended && (
                                <p className="calc-action__warn">
                                    <i className="fa-solid fa-triangle-exclamation me-2" aria-hidden="true" />
                                    This auction hasn't ended yet.
                                </p>
                            )}
                            <button type="button" onClick={handleClick} className="btn btn-primary btn-lg w-100" disabled={busy}>
                                {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                                Calculate Results
                            </button>
                        </div>
                    )}
                    {error && (
                        <p className="calc-error" role="alert">
                            <i className="fa-solid fa-circle-exclamation me-2" aria-hidden="true" />
                            {error}
                        </p>
                    )}
                </section>
            </div>
        </div>
    );
}
