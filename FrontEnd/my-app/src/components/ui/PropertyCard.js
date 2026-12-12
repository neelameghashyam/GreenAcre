import { useState } from 'react';
import { Link } from 'react-router-dom';
import fileUrl from '../../utils/fileUrl';
import { formatArea, formatDate, formatINR, formatNumber, propertyLocation, propertyTitle } from '../../utils/format';
import { StatusBadge } from './Badge';

// Listing card for a property. layout: 'grid' (image on top) or 'list' (image left).
// `actions` replaces the default "View Details" link (owner/staff buttons).
// excerpt: show the start of the description; showDate: add the listed date to the facts.
export default function PropertyCard({ post, layout = 'grid', actions, showApproval = false, excerpt = false, showDate = false, linkLabel = 'View Details', headingAs: Heading = 'h3', className = '' }) {
    const [imgFailed, setImgFailed] = useState(false);
    const to = `/property/${post._id}`;
    const hasImage = post.file && !imgFailed;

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
                <div className="ga-prop-card__meta">
                    <span className="ga-prop-card__type">{post.propertyType}</span>
                    {showApproval && <StatusBadge status={post.approved ? 'approved' : 'pending'} />}
                </div>
                <Heading className="ga-prop-card__title">
                    <Link to={to}>{propertyTitle(post)}</Link>
                </Heading>
                <p className="ga-prop-card__location">
                    <i className="fa-solid fa-location-dot" aria-hidden="true" /> {propertyLocation(post) || 'Location not given'}
                </p>
                {excerpt && post.description && <p className="ga-prop-card__excerpt ga-truncate-2">{post.description}</p>}
                <ul className="ga-prop-card__facts">
                    <li>
                        <i className="fa-solid fa-ruler-combined" aria-hidden="true" />
                        <span>{formatArea(post.area, post.unitMeasurement)}</span>
                    </li>
                    {typeof post.views === 'number' && (
                        <li>
                            <i className="fa-regular fa-eye" aria-hidden="true" />
                            <span>{formatNumber(post.views)} views</span>
                        </li>
                    )}
                    {showDate && post.createdAt && (
                        <li>
                            <i className="fa-regular fa-calendar" aria-hidden="true" />
                            <span>Listed {formatDate(post.createdAt)}</span>
                        </li>
                    )}
                </ul>
                <div className="ga-prop-card__footer">
                    <span className="ga-price ga-prop-card__price">{formatINR(post.price)}</span>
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
