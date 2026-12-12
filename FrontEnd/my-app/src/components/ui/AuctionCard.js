import { useState } from 'react';
import { Link } from 'react-router-dom';
import fileUrl from '../../utils/fileUrl';
import { auctionStatus, formatDate, formatINR } from '../../utils/format';
import { auctionCategoryLabel } from '../../utils/labels';
import { StatusBadge } from './Badge';
import Countdown from './Countdown';

// Auction entry: status, title, the bid that matters now and when bidding closes.
export default function AuctionCard({ auction, layout = 'grid', actions, highestBid, linkLabel = 'View auction', headingAs: Heading = 'h3', className = '' }) {
    const [imgFailed, setImgFailed] = useState(false);
    const status = auctionStatus(auction);
    const to = `/auction/${auction._id}`;
    const hasImage = auction.file && !imgFailed;
    const [amountLabel, amount] =
        status === 'finalized' ? ['Final bid', auction.finalBid] : highestBid > 0 ? ['Highest bid', highestBid] : ['Starting bid', auction.startBid];
    const dateLabel = { live: 'Closes', upcoming: 'Opens', pending: 'Opens' }[status] || 'Closed';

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
                <Heading className="ga-auc-card__title">
                    <Link to={to}>{auction.title}</Link>
                </Heading>
                <p className="ga-auc-card__category">{auctionCategoryLabel(auction.category)}</p>

                <dl className="ga-auc-card__key">
                    <div>
                        <dt>{amountLabel}</dt>
                        <dd className="ga-price">{formatINR(amount)}</dd>
                    </div>
                    <div>
                        <dt>{dateLabel}</dt>
                        <dd>
                            {formatDate(status === 'upcoming' || status === 'pending' ? auction.startDate : auction.endDate)}
                            {status === 'live' && <Countdown to={auction.endDate} prefix="in" className="ga-auc-card__left" />}
                            {status === 'upcoming' && <Countdown to={auction.startDate} prefix="in" doneLabel="Starting now" className="ga-auc-card__left" />}
                            {status === 'finalized' && <span className="ga-auc-card__left">Won by {auction.bidderName}</span>}
                        </dd>
                    </div>
                </dl>

                {auction.description && <p className="ga-auc-card__desc ga-truncate-2">{auction.description}</p>}

                <div className="ga-auc-card__footer">
                    {actions || (
                        <Link to={to} className="btn btn-sm btn-outline-primary">
                            {linkLabel}
                        </Link>
                    )}
                </div>
            </div>
        </article>
    );
}
