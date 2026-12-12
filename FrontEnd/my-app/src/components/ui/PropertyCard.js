import { useState } from 'react';
import { Link } from 'react-router-dom';
import fileUrl from '../../utils/fileUrl';
import { formatArea, formatDate, formatINR, formatNumber, pricePerAcre, propertyLocation, propertyTitle } from '../../utils/format';
import { StatusBadge } from './Badge';

// Listing for a property: photo, price and area first, then what and where it is. layout: 'grid' (image on top) or 'list' (image left).
// `actions` replaces the default "View Details" link (owner/staff buttons).
// excerpt: show the start of the description; showDate: add the listed date to the facts.
export default function PropertyCard({ post, layout = 'grid', actions, showApproval = false, excerpt = false, showDate = false, linkLabel = 'View Details', headingAs: Heading = 'h3', className = '' }) {
    const [imgFailed, setImgFailed] = useState(false);
    const to = `/property/${post._id}`;
    const hasImage = post.file && !imgFailed;
    const facts = [
        pricePerAcre(post),
        typeof post.views === 'number' && `${formatNumber(post.views)} ${post.views === 1 ? 'view' : 'views'}`,
        showDate && post.createdAt && `Listed ${formatDate(post.createdAt)}`,
    ].filter(Boolean);

    return (
        <article className={`ga-card ga-prop-card ga-prop-card--${layout} ${className}`}>
            <Link to={to} className="ga-prop-card__media" tabIndex={-1} aria-hidden="true">
                {hasImage ? (
                    <img src={fileUrl(post.file)} alt="" loading="lazy" onError={() => setImgFailed(true)} />
                ) : (
                    <span className="ga-media-placeholder">
                        <i className="fa-solid fa-seedling" />
                    </span>
                )}
                {post.type && <StatusBadge status={post.type} className="ga-prop-card__purpose" />}
            </Link>
            <div className="ga-prop-card__body">
                <div className="ga-prop-card__key">
                    <span className="ga-price ga-prop-card__price">{formatINR(post.price)}</span>
                    <span className="ga-prop-card__area">{formatArea(post.area, post.unitMeasurement)}</span>
                </div>
                <Heading className="ga-prop-card__title">
                    <Link to={to}>{propertyTitle(post)}</Link>
                </Heading>
                <p className="ga-prop-card__location">
                    {propertyLocation(post) || 'Location not given'}
                </p>
                {excerpt && post.description && <p className="ga-prop-card__excerpt ga-truncate-2">{post.description}</p>}
                {facts.length > 0 && (
                    <ul className="ga-prop-card__facts">
                        {facts.map((f) => (
                            <li key={f}>{f}</li>
                        ))}
                    </ul>
                )}
                <div className="ga-prop-card__footer">
                    {showApproval && <StatusBadge status={post.approved ? 'approved' : 'pending'} />}
                    {actions || (
                        <Link to={to} className="ga-prop-card__more">
                            {linkLabel}
                        </Link>
                    )}
                </div>
            </div>
        </article>
    );
}
