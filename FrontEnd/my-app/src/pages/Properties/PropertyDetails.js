import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import mapPin from '../../assets/art/map-pin.svg';
import axios from '../../config/axios';
import fileUrl from '../../utils/fileUrl';
import { OWNERSHIP, PURPOSES, UNITS } from '../../utils/labels';
import { formatArea, formatDate, formatINR, formatNumber, propertyLocation } from '../../utils/format';
import { Avatar, EmptyState, ErrorState, Modal, PropertyCard, Skeleton, StatusBadge } from '../../components/ui';
import '../../styles/pages/property-details.css';

const icon = new L.Icon({
    iconUrl: mapPin,
    iconSize: [30, 40],
    iconAnchor: [15, 40],
    popupAnchor: [0, -40],
});

// mapLocation is stored as ["lat,lng"]. Returns null unless both are valid, non-zero numbers.
const parseCoords = (mapLocation) => {
    const raw = Array.isArray(mapLocation) ? mapLocation[0] : mapLocation;
    if (typeof raw !== 'string') return null;
    const [lat, lng] = raw.split(',').map((v) => Number(v.trim()));
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    return [lat, lng];
};

function DetailsSkeleton() {
    return (
        <div className="ga-container ga-page" aria-busy="true" aria-label="Loading property">
            <Skeleton width="40%" height="0.9rem" className="mb-3" />
            <Skeleton width="65%" height="2.4rem" className="mb-5" />
            <div className="pd-layout">
                <div>
                    <Skeleton height="auto" className="pd-media-skeleton" radius="var(--r-xl)" />
                    <Skeleton height="1rem" className="mt-4" />
                    <Skeleton width="80%" height="1rem" className="mt-2" />
                </div>
                <div>
                    <Skeleton height="220px" radius="var(--r-lg)" />
                </div>
            </div>
        </div>
    );
}

export default function PropertyDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [property, setProperty] = useState(null);
    const [user, setUser] = useState(false);
    const [ownerDetails, setOwnerDetails] = useState(null);
    const [ownerBusy, setOwnerBusy] = useState(false);
    const [ownerError, setOwnerError] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null); // 'notfound' | 'failed'
    const [reloadKey, setReloadKey] = useState(0);
    const [zoomed, setZoomed] = useState(false);
    const [imgFailed, setImgFailed] = useState(false);
    const [related, setRelated] = useState([]);
    const mapRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        const fetchProperty = async () => {
            setLoading(true);
            setError(null);
            setUser(false);
            setOwnerDetails(null);
            setImgFailed(false);
            try {
                const response = await axios.get(`/api/property/post/${id}`);
                if (cancelled) return;
                if (!response.data) setError('notfound');
                setProperty(response.data);
            } catch (err) {
                if (cancelled) return;
                const status = err.response?.status;
                setError(status === 404 || status === 400 ? 'notfound' : 'failed');
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        fetchProperty();
        return () => {
            cancelled = true;
        };
    }, [id, reloadKey]);

    // Related listings load after the main property, so they never hold the page up.
    useEffect(() => {
        if (!property) return undefined;
        let cancelled = false;
        axios
            .get('/api/property/posts')
            .then((res) => {
                if (cancelled || !Array.isArray(res.data)) return;
                const others = res.data.filter((p) => p.approved && p._id !== property._id);
                const score = (p) => (p.propertyType === property.propertyType ? 2 : 0) + (p.state === property.state ? 1 : 0);
                setRelated(
                    others
                        .filter((p) => score(p) > 0)
                        .sort((a, b) => score(b) - score(a) || new Date(b.createdAt) - new Date(a.createdAt))
                        .slice(0, 3)
                );
            })
            .catch(() => setRelated([]));
        return () => {
            cancelled = true;
        };
    }, [property]);

    const coords = useMemo(() => parseCoords(property?.mapLocation), [property]);

    if (loading) return <DetailsSkeleton />;
    if (error === 'notfound' || (!error && !property)) {
        return (
            <div className="ga-container ga-page">
                <EmptyState
                    icon="fa-solid fa-map-location-dot"
                    title="Property not found"
                    titleAs="h1"
                    action={
                        <Link to="/home" className="btn btn-primary">
                            Browse properties
                        </Link>
                    }
                >
                    This listing may have been removed or the link is incorrect.
                </EmptyState>
            </div>
        );
    }
    if (error) {
        return (
            <div className="ga-container ga-page">
                <ErrorState
                    title="Couldn't load this property"
                    titleAs="h1"
                    onRetry={() => setReloadKey((k) => k + 1)}
                    action={
                        <Link to="/home" className="btn btn-outline-primary">
                            Back to properties
                        </Link>
                    }
                />
            </div>
        );
    }

    const handleView = async () => {
        try {
            const token = localStorage.getItem('token');
            if (token) {
                setOwnerBusy(true);
                setOwnerError('');
                const response = await axios.get(`/api/user/${property.user}`, {
                    headers: { Authorization: token },
                });

                setOwnerDetails(response.data);
                setUser(true);
                await axios.put(`/api/property/views/${property._id}`);
                setProperty((p) => ({ ...p, views: (p.views || 0) + 1 }));
            } else {
                navigate('/login');
            }
        } catch (err) {
            console.error('Error fetching owner details:', err);
            setOwnerError("Couldn't load the owner's details. Please try again.");
        } finally {
            setOwnerBusy(false);
        }
    };

    const handleMarkerClick = () => {
        if (mapRef.current && coords) {
            mapRef.current.setView(coords, 10);
        }
    };

    const place = [property.city, property.state].filter(Boolean).join(', ');
    const heading = `${property.propertyType || 'Property'}${place ? ` in ${place}` : ''}`;
    const hasImage = property.file && !imgFailed;
    const purposeLabel = PURPOSES[property.type] || property.type;

    const facts = [
        { icon: 'fa-solid fa-ruler-combined', label: 'Area', value: formatArea(property.area, property.unitMeasurement) },
        { icon: 'fa-solid fa-seedling', label: 'Property type', value: property.propertyType || '—' },
        { icon: 'fa-solid fa-tag', label: 'Purpose', value: purposeLabel || '—' },
        { icon: 'fa-solid fa-file-signature', label: 'Ownership', value: OWNERSHIP[property.ownerShip] || property.ownerShip || '—' },
        { icon: 'fa-solid fa-hashtag', label: 'Pincode', value: property.pincode || '—' },
        { icon: 'fa-regular fa-calendar', label: 'Listed on', value: formatDate(property.createdAt) },
    ];

    const priceLabel = property.type === 'rent' ? 'Rent' : property.type === 'lease' ? 'Lease amount' : 'Asking price';

    const breadcrumb = [
        { label: 'Properties', to: '/home' },
        property.state && { label: property.state, to: `/home?state=${encodeURIComponent(property.state)}` },
        property.city && {
            label: property.city,
            to: `/home?state=${encodeURIComponent(property.state || '')}&district=${encodeURIComponent(property.city)}`,
        },
    ].filter(Boolean);

    return (
        <div className="page-property-details ga-container ga-page">
            <nav aria-label="Breadcrumb">
                <ol className="ga-breadcrumb">
                    {breadcrumb.map((b) => (
                        <li key={b.label}>
                            <Link to={b.to}>{b.label}</Link>
                        </li>
                    ))}
                </ol>
            </nav>

            <header className="pd-header">
                <div className="pd-header__badges">
                    {property.type && <StatusBadge status={property.type} />}
                    {!property.approved && <StatusBadge status="pending" />}
                    <span className="pd-header__views">
                        <i className="fa-regular fa-eye" aria-hidden="true" /> {formatNumber(property.views || 0)} views
                    </span>
                </div>
                <h1 className="pd-header__title">{heading}</h1>
                {property.address && (
                    <p className="pd-header__address">
                        <i className="fa-solid fa-location-dot" aria-hidden="true" /> {property.address}
                    </p>
                )}
            </header>

            <div className="pd-layout">
                <div className="pd-media">
                    {hasImage ? (
                        <button type="button" className="pd-media__btn" onClick={() => setZoomed(true)} aria-label="Enlarge photo">
                            <img src={fileUrl(property.file)} alt={heading} onError={() => setImgFailed(true)} />
                            <span className="pd-media__zoom" aria-hidden="true">
                                <i className="fa-solid fa-expand" />
                            </span>
                        </button>
                    ) : (
                        <div className="pd-media__placeholder">
                            <i className="fa-solid fa-seedling" aria-hidden="true" />
                            <span>No photo provided</span>
                        </div>
                    )}
                </div>

                <aside className="pd-aside" aria-label="Price and owner">
                    <div className="pd-aside__inner">
                        <section className="ga-card pd-card pd-price">
                            <span className="pd-price__label">{priceLabel}</span>
                            <span className="ga-price pd-price__value">{formatINR(property.price)}</span>
                            <ul className="pd-price__facts">
                                <li>
                                    <i className="fa-solid fa-ruler-combined" aria-hidden="true" />
                                    {formatArea(property.area, property.unitMeasurement)}
                                </li>
                                {place && (
                                    <li>
                                        <i className="fa-solid fa-location-dot" aria-hidden="true" />
                                        {place}
                                    </li>
                                )}
                            </ul>
                        </section>

                        <section className="ga-card pd-card pd-owner" aria-labelledby="pd-owner-title">
                            <h2 id="pd-owner-title" className="pd-card__title">
                                Contact the owner
                            </h2>
                            {user && ownerDetails ? (
                                <div className="pd-owner__info">
                                    <div className="pd-owner__who">
                                        <Avatar name={ownerDetails.name} size={48} />
                                        <div>
                                            <span className="pd-owner__name">{ownerDetails.name}</span>
                                            <span className="pd-owner__role">Property owner</span>
                                        </div>
                                    </div>
                                    <ul className="pd-owner__contacts">
                                        {ownerDetails.email && (
                                            <li>
                                                <i className="fa-regular fa-envelope" aria-hidden="true" />
                                                <a href={`mailto:${ownerDetails.email}`}>{ownerDetails.email}</a>
                                            </li>
                                        )}
                                        {ownerDetails.phone && (
                                            <li>
                                                <i className="fa-solid fa-phone" aria-hidden="true" />
                                                <a href={`tel:+91${ownerDetails.phone}`}>+91-{ownerDetails.phone}</a>
                                            </li>
                                        )}
                                    </ul>
                                    <div className="pd-owner__actions">
                                        {ownerDetails.phone && (
                                            <a className="btn btn-primary" href={`tel:+91${ownerDetails.phone}`}>
                                                <i className="fa-solid fa-phone me-2" aria-hidden="true" />
                                                Call
                                            </a>
                                        )}
                                        {ownerDetails.email && (
                                            <a className="btn btn-outline-primary" href={`mailto:${ownerDetails.email}?subject=${encodeURIComponent(`Enquiry: ${heading}`)}`}>
                                                <i className="fa-regular fa-envelope me-2" aria-hidden="true" />
                                                Email
                                            </a>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <p className="pd-owner__hint">See the owner's name, phone number and email to discuss this property directly.</p>
                                    <button type="button" className="btn btn-primary w-100" onClick={handleView} disabled={ownerBusy}>
                                        {ownerBusy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                                        View Owner Details
                                    </button>
                                    {ownerError && (
                                        <p className="pd-owner__error" role="alert">
                                            {ownerError}
                                        </p>
                                    )}
                                </>
                            )}
                        </section>
                    </div>
                </aside>

                <div className="pd-main">
                    <section className="pd-section" aria-labelledby="pd-facts-title">
                        <h2 id="pd-facts-title" className="pd-section__title">
                            Key facts
                        </h2>
                        <dl className="pd-facts">
                            {facts.map((f) => (
                                <div key={f.label} className="pd-fact">
                                    <i className={f.icon} aria-hidden="true" />
                                    <div>
                                        <dt>{f.label}</dt>
                                        <dd>{f.value}</dd>
                                    </div>
                                </div>
                            ))}
                        </dl>
                        {property.unitMeasurement && UNITS[property.unitMeasurement] && (
                            <p className="pd-note">Area is given in {UNITS[property.unitMeasurement].toLowerCase()}, as entered by the owner.</p>
                        )}
                    </section>

                    {property.description && (
                        <section className="pd-section" aria-labelledby="pd-desc-title">
                            <h2 id="pd-desc-title" className="pd-section__title">
                                About this property
                            </h2>
                            <p className="ga-pre-line pd-desc">{property.description}</p>
                        </section>
                    )}

                    <section className="pd-section" aria-labelledby="pd-loc-title">
                        <div className="pd-section__head">
                            <h2 id="pd-loc-title" className="pd-section__title">
                                Location
                            </h2>
                            {coords && (
                                <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${coords[0]},${coords[1]}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="pd-section__link"
                                >
                                    Open in Google Maps <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
                                </a>
                            )}
                        </div>
                        <p className="pd-address">
                            {[property.address, propertyLocation(property), property.pincode].filter(Boolean).join(', ') || 'Address not given'}
                        </p>
                        {coords ? (
                            <div className="pd-map">
                                <MapContainer center={coords} zoom={13} style={{ height: '100%', width: '100%' }} ref={mapRef} scrollWheelZoom={false}>
                                    <TileLayer
                                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                    />
                                    <Marker position={coords} icon={icon} eventHandlers={{ click: handleMarkerClick }}>
                                        <Popup>{property.city || heading}</Popup>
                                    </Marker>
                                </MapContainer>
                            </div>
                        ) : (
                            <p className="pd-note">The owner hasn't pinned this property on the map.</p>
                        )}
                    </section>
                </div>
            </div>

            {related.length > 0 && (
                <section className="pd-related" aria-labelledby="pd-related-title">
                    <div className="pd-section__head">
                        <h2 id="pd-related-title" className="pd-section__title">
                            Similar properties
                        </h2>
                        <Link to={`/home?type=${encodeURIComponent(property.propertyType || '')}`} className="pd-section__link">
                            View more
                        </Link>
                    </div>
                    <div className="ga-grid ga-grid--3">
                        {related.map((p) => (
                            <PropertyCard key={p._id} post={p} />
                        ))}
                    </div>
                </section>
            )}

            {hasImage && (
                <Modal show={zoomed} onHide={() => setZoomed(false)} centered size="xl" contentClassName="pd-lightbox" aria-label="Property photo">
                    <Modal.Header closeButton closeVariant="white">
                        <Modal.Title as="h2" className="h6 mb-0">
                            {heading}
                        </Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <img src={fileUrl(property.file)} alt={heading} />
                    </Modal.Body>
                </Modal>
            )}
        </div>
    );
}
