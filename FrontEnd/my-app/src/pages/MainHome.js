import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from '../config/axios';
import statesData from '../StatesAndDistricts.json';
import { PROPERTY_TYPES } from '../utils/labels';
import { auctionStatus, formatDate, readingTime } from '../utils/format';
import fileUrl from '../utils/fileUrl';
import { AuctionCard, CardGridSkeleton, PropertyCard } from '../components/ui';
import heroImg from '../assets/art/hero-fields.svg';
import farmLandImg from '../assets/art/cat-farmland.svg';
import dairyImg from '../assets/art/cat-dairy.svg';
import poultryImg from '../assets/art/cat-poultry.svg';
import agriIndustrialImg from '../assets/art/cat-agri-industrial.svg';
import otherImg from '../assets/art/cat-other.svg';
import ctaImg from '../assets/art/growth.svg';
import '../styles/pages/landing.css';

const CATEGORY_IMAGES = {
    'Farm Land': farmLandImg,
    'Dairy Farm': dairyImg,
    'Poultry Farm': poultryImg,
    'Agri Industrial': agriIndustrialImg,
    Other: otherImg,
};

const WHY = [
    {
        icon: 'fa-solid fa-shield-halved',
        title: 'Reviewed listings',
        text: 'Every property and auction is checked by a moderator before it goes live.',
    },
    {
        icon: 'fa-solid fa-gavel',
        title: 'Transparent auctions',
        text: 'Bids are recorded as they happen and the winner is decided by the highest valid bid.',
    },
    {
        icon: 'fa-solid fa-map-location-dot',
        title: 'Exact locations',
        text: 'Each listing is pinned on a map with its full address, state and district.',
    },
    {
        icon: 'fa-solid fa-calculator',
        title: 'Free tools',
        text: 'Convert land units and generate rent receipts in seconds, no account needed.',
    },
];

const STEPS = [
    { title: 'Post or browse', text: 'List your land, farm or plot in a few steps, or search listings across India.' },
    { title: 'Moderator review', text: 'Our team checks each listing before it is published, so buyers see real offers.' },
    { title: 'Connect or bid', text: 'Contact owners directly, or subscribe to bid in live auctions.' },
];

function HeroSearch() {
    const navigate = useNavigate();
    const [type, setType] = useState('');
    const [state, setState] = useState('');
    const [district, setDistrict] = useState('');
    const districts = useMemo(() => statesData.find((s) => s.state === state)?.districts || [], [state]);

    const submit = (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (type) params.set('type', type);
        if (state) params.set('state', state);
        if (district) params.set('district', district);
        const qs = params.toString();
        navigate(qs ? `/home?${qs}` : '/home');
    };

    return (
        <form className="landing-search" onSubmit={submit} role="search" aria-label="Find properties">
            <div className="landing-search__field">
                <label htmlFor="hero-type">Property type</label>
                <select id="hero-type" className="form-select" value={type} onChange={(e) => setType(e.target.value)}>
                    <option value="">All types</option>
                    {PROPERTY_TYPES.map((t) => (
                        <option key={t} value={t}>
                            {t}
                        </option>
                    ))}
                </select>
            </div>
            <div className="landing-search__field">
                <label htmlFor="hero-state">State</label>
                <select
                    id="hero-state"
                    className="form-select"
                    value={state}
                    onChange={(e) => {
                        setState(e.target.value);
                        setDistrict('');
                    }}
                >
                    <option value="">All states</option>
                    {statesData.map((s) => (
                        <option key={s.state} value={s.state}>
                            {s.state}
                        </option>
                    ))}
                </select>
            </div>
            <div className="landing-search__field">
                <label htmlFor="hero-district">District</label>
                <select id="hero-district" className="form-select" value={district} onChange={(e) => setDistrict(e.target.value)} disabled={!state}>
                    <option value="">{state ? 'All districts' : 'Choose a state first'}</option>
                    {districts.map((d) => (
                        <option key={d} value={d}>
                            {d}
                        </option>
                    ))}
                </select>
            </div>
            <button type="submit" className="btn btn-primary btn-lg landing-search__submit">
                <i className="fa-solid fa-magnifying-glass me-2" aria-hidden="true" />
                Search land
            </button>
        </form>
    );
}

function SectionHead({ eyebrow, title, text, link }) {
    return (
        <div className="landing-head">
            <div>
                <span className="eyebrow">{eyebrow}</span>
                <h2 className="landing-head__title">{title}</h2>
                {text && <p className="landing-head__text">{text}</p>}
            </div>
            {link && (
                <Link to={link.to} className="landing-head__link">
                    {link.label} <i className="fa-solid fa-arrow-right" aria-hidden="true" />
                </Link>
            )}
        </div>
    );
}

const MainHome = () => {
    const [properties, setProperties] = useState(null); // null = loading
    const [auctions, setAuctions] = useState(null);
    const [articles, setArticles] = useState(null);

    // Three public endpoints, loaded in parallel; each section copes with its own failure.
    useEffect(() => {
        let cancelled = false;
        Promise.allSettled([axios.get('/api/property/posts'), axios.get('/api/auction/all'), axios.get('/api/article/get-all')]).then(
            ([p, a, ar]) => {
                if (cancelled) return;
                setProperties(p.status === 'fulfilled' && Array.isArray(p.value.data) ? p.value.data.filter((x) => x.approved) : []);
                setAuctions(a.status === 'fulfilled' && Array.isArray(a.value.data) ? a.value.data : []);
                setArticles(ar.status === 'fulfilled' && Array.isArray(ar.value.data) ? ar.value.data : []);
            }
        );
        return () => {
            cancelled = true;
        };
    }, []);

    const counts = useMemo(() => {
        const c = Object.fromEntries(PROPERTY_TYPES.map((t) => [t, 0]));
        (properties || []).forEach((p) => {
            if (p.propertyType in c) c[p.propertyType] += 1;
        });
        return c;
    }, [properties]);

    const featured = useMemo(
        () =>
            [...(properties || [])]
                .sort((a, b) => (b.views || 0) - (a.views || 0) || new Date(b.createdAt) - new Date(a.createdAt))
                .slice(0, 6),
        [properties]
    );

    const featuredAuctions = useMemo(() => {
        const rank = { live: 0, upcoming: 1 };
        return (auctions || [])
            .filter((a) => ['live', 'upcoming'].includes(auctionStatus(a)))
            .sort((a, b) => rank[auctionStatus(a)] - rank[auctionStatus(b)] || new Date(a.endDate) - new Date(b.endDate))
            .slice(0, 3);
    }, [auctions]);

    const latestArticles = useMemo(
        () => [...(articles || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 3),
        [articles]
    );

    return (
        <div className="page-landing">
            {/* Hero */}
            <section className="landing-hero" aria-labelledby="landing-title">
                <img className="landing-hero__img" src={heroImg} alt="" fetchpriority="high" />
                <div className="landing-hero__shade" aria-hidden="true" />
                <div className="ga-container landing-hero__content">
                    <span className="landing-hero__eyebrow">Agricultural land marketplace</span>
                    <h1 id="landing-title" className="landing-hero__title">
                        Find Land.
                        <br />
                        Grow Opportunities.
                    </h1>
                    <p className="landing-hero__text">
                        Buy, sell, lease or bid on farm land, dairy and poultry farms and agri-industrial plots across India, with every listing reviewed
                        before it goes live.
                    </p>
                    <div className="landing-hero__actions">
                        <Link to="/home" className="btn btn-gold btn-lg">
                            Browse Properties
                        </Link>
                        <Link to="/property" className="btn btn-lg landing-hero__ghost">
                            Post Your Property
                        </Link>
                    </div>
                </div>
            </section>

            <div className="ga-container landing-search-wrap">
                <HeroSearch />
            </div>

            {/* Categories */}
            <section className="ga-section landing-categories" aria-labelledby="cat-title">
                <div className="ga-container">
                    <SectionHead eyebrow="Browse by category" title={<span id="cat-title">What are you looking for?</span>} />
                    <div className="landing-cats">
                        {PROPERTY_TYPES.map((t) => (
                            <Link key={t} to={`/home?type=${encodeURIComponent(t)}`} className="landing-cat">
                                <img src={CATEGORY_IMAGES[t]} alt="" loading="lazy" />
                                <span className="landing-cat__shade" aria-hidden="true" />
                                <span className="landing-cat__text">
                                    <span className="landing-cat__name">{t}</span>
                                    {properties && (
                                        <span className="landing-cat__count">
                                            {counts[t]} {counts[t] === 1 ? 'listing' : 'listings'}
                                        </span>
                                    )}
                                </span>
                            </Link>
                        ))}
                    </div>
                </div>
            </section>

            {/* Featured properties */}
            {(properties === null || featured.length > 0) && (
                <section className="ga-section landing-featured" aria-labelledby="featured-title">
                    <div className="ga-container">
                        <SectionHead
                            eyebrow="Featured properties"
                            title={<span id="featured-title">Most viewed listings</span>}
                            link={{ to: '/home', label: 'View all properties' }}
                        />
                        {properties === null ? (
                            <CardGridSkeleton count={3} className="ga-grid ga-grid--3" />
                        ) : (
                            <div className="ga-grid ga-grid--3">
                                {featured.map((p) => (
                                    <PropertyCard key={p._id} post={p} />
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* Featured auctions */}
            {(auctions === null || featuredAuctions.length > 0) && (
                <section className="ga-section landing-auctions" aria-labelledby="auctions-title">
                    <div className="ga-container">
                        <SectionHead
                            eyebrow="Auctions"
                            title={<span id="auctions-title">Live and upcoming auctions</span>}
                            text="Land, machinery and livestock sold to the highest bidder."
                            link={{ to: '/auctions', label: 'See all auctions' }}
                        />
                        {auctions === null ? (
                            <CardGridSkeleton count={3} className="ga-grid ga-grid--3" />
                        ) : (
                            <div className="ga-grid ga-grid--3">
                                {featuredAuctions.map((a) => (
                                    <AuctionCard key={a._id} auction={a} />
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* Why GreenAcre */}
            <section className="ga-section landing-why" aria-labelledby="why-title">
                <div className="ga-container">
                    <SectionHead eyebrow="Why GreenAcre" title={<span id="why-title">A safer way to trade agricultural land</span>} />
                    <div className="landing-why__grid">
                        {WHY.map((w) => (
                            <div key={w.title} className="landing-why__item">
                                <span className="landing-why__icon" aria-hidden="true">
                                    <i className={w.icon} />
                                </span>
                                <h3 className="landing-why__title">{w.title}</h3>
                                <p className="landing-why__text">{w.text}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* How it works */}
            <section className="ga-section landing-how" aria-labelledby="how-title">
                <div className="ga-container">
                    <SectionHead eyebrow="How it works" title={<span id="how-title">From listing to deal in three steps</span>} />
                    <ol className="landing-steps">
                        {STEPS.map((s, i) => (
                            <li key={s.title} className="landing-step">
                                <span className="landing-step__num" aria-hidden="true">
                                    {i + 1}
                                </span>
                                <h3 className="landing-step__title">{s.title}</h3>
                                <p className="landing-step__text">{s.text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            {/* Insights */}
            {latestArticles.length > 0 && (
                <section className="ga-section landing-insights" aria-labelledby="insights-title">
                    <div className="ga-container">
                        <SectionHead
                            eyebrow="Insights"
                            title={<span id="insights-title">News and guides for land owners</span>}
                            link={{ to: '/articles', label: 'All articles' }}
                        />
                        <div className="ga-grid ga-grid--3">
                            {latestArticles.map((a) => (
                                <article key={a._id} className="ga-card landing-article">
                                    <Link to={`/article/${a._id}`} className="landing-article__media" tabIndex={-1} aria-hidden="true">
                                        {a.file ? (
                                            <img src={fileUrl(a.file)} alt="" loading="lazy" />
                                        ) : (
                                            <span className="ga-media-placeholder">
                                                <i className="fa-regular fa-newspaper" />
                                            </span>
                                        )}
                                    </Link>
                                    <div className="landing-article__body">
                                        <span className="landing-article__meta">
                                            <span className="text-capitalize">{a.category}</span> · {formatDate(a.createdAt)} · {readingTime(a.body)} min read
                                        </span>
                                        <h3 className="landing-article__title">
                                            <Link to={`/article/${a._id}`}>{a.title}</Link>
                                        </h3>
                                        <p className="landing-article__excerpt ga-truncate-3">{a.body}</p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Call to action */}
            <section className="landing-cta-wrap" aria-labelledby="cta-title">
                <div className="ga-container">
                    <div className="landing-cta">
                        <img src={ctaImg} alt="" loading="lazy" className="landing-cta__img" />
                        <div className="landing-cta__content">
                            <h2 id="cta-title" className="landing-cta__title">
                                Have agricultural land to sell or lease?
                            </h2>
                            <p className="landing-cta__text">List it on GreenAcre and reach buyers and tenants across India. It takes a few minutes.</p>
                            <div className="landing-cta__actions">
                                <Link to="/property" className="btn btn-gold btn-lg">
                                    Post Property
                                </Link>
                                <Link to="/auctions" className="btn btn-lg landing-hero__ghost">
                                    Browse Auctions
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default MainHome;
