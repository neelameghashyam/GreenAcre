import { useState } from 'react';
import { Link } from 'react-router-dom';
import fileUrl from '../../utils/fileUrl';
import { auctionStatus, formatDate, formatINR } from '../../utils/format';
import { auctionCategoryLabel } from '../../utils/labels';
import { StatusBadge } from './Badge';
import Countdown from './Countdown';

// Listing card for an auction: status, countdown, start bid, optional highest bid / result.
export default function AuctionCard({ auction, layout = 'grid', actions, highestBid, linkLabel = 'View auction', headingAs: Heading = 'h3', className = '' }) {
    const [imgFailed, setImgFailed] = useState(false);
    const status = auctionStatus(auction);
    const to = `/auction/${auction._id}`;
    const hasImage = auction.file && !imgFailed;

    return (
        <article className={`ga-card ga-auc-card ga-auc-card--${layout} ${className}`}>
            <Link to={to} className="ga-auc-card__media" tabIndex={-1} aria-hidden="true">
                {hasImage ? (
                    <img src={fileUrl(auction.file)} alt="" loading="lazy" onError={() => setImgFailed(true)} />
                ) : (
                    <span className="ga-media-placeholder">
                        <i className="fa-solid fa-gavel" />
                    </span>
                )}
                <StatusBadge status={status} className="ga-auc-card__status" />
            </Link>
            <div className="ga-auc-card__body">
                <span className="ga-auc-card__category">{auctionCategoryLabel(auction.category)}</span>
                <Heading className="ga-auc-card__title">
                    <Link to={to}>{auction.title}</Link>
                </Heading>
                {auction.description && <p className="ga-auc-card__desc ga-truncate-2">{auction.description}</p>}

                <div className="ga-auc-card__timer">
                    {status === 'live' && <Countdown to={auction.endDate} prefix="Ends in" />}
                    {status === 'upcoming' && <Countdown to={auction.startDate} prefix="Starts in" doneLabel="Starting now" />}
                    {(status === 'ended' || status === 'pending') && (
                        <span className="ga-countdown ga-countdown--done">
                            <i className="fa-regular fa-calendar" aria-hidden="true" />
                            {status === 'ended' ? `Ended ${formatDate(auction.endDate)}` : `Starts ${formatDate(auction.startDate)}`}
                        </span>
                    )}
                    {status === 'finalized' && (
                        <span className="ga-countdown ga-countdown--done">
                            <i className="fa-solid fa-trophy" aria-hidden="true" />
                            Won by {auction.bidderName}
                        </span>
                    )}
                </div>

                <dl className="ga-auc-card__prices">
                    <div>
                        <dt>{status === 'finalized' ? 'Final bid' : 'Starting bid'}</dt>
                        <dd className="ga-price">{formatINR(status === 'finalized' ? auction.finalBid : auction.startBid)}</dd>
                    </div>
                    {highestBid > 0 && status !== 'finalized' && (
                        <div>
                            <dt>Highest bid</dt>
                            <dd className="ga-price">{formatINR(highestBid)}</dd>
                        </div>
                    )}
                </dl>

                <div className="ga-auc-card__footer">
                    {actions || (
                        <Link to={to} className="btn btn-sm btn-primary w-100">
                            {linkLabel}
                        </Link>
                    )}
                </div>
            </div>
        </article>
    );
}
