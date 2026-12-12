import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import heroImg from '../bgImgs/rice-transplanting.jpg';
import '../styles/pages/static.css';

const OFFERS = [
    { icon: 'fa-map-location-dot', title: 'Land listings', text: 'Farm land, dairy and poultry farms and agri-industrial plots for sale, rent or lease across India.', to: '/home' },
    { icon: 'fa-shield-halved', title: 'Moderated approvals', text: 'Every listing and auction is reviewed by our team before it goes live.', to: null },
    { icon: 'fa-gavel', title: 'Online auctions', text: 'Sellers reach a wide audience; subscribed buyers bid in real time.', to: '/auctions' },
    { icon: 'fa-calculator', title: 'Free tools', text: 'Convert land area units and generate rent receipts in seconds.', to: '/area-converter' },
    { icon: 'fa-newspaper', title: 'Insights', text: 'News, guides and research for farmers, buyers and investors.', to: '/articles' },
];

const WHY = [
    {
        title: 'Expertise in Agricultural Realty',
        text: 'Our team consists of professionals with extensive knowledge in agriculture and real estate, ensuring that we understand and cater to the unique needs of our clients.',
    },
    {
        title: 'Transforming Agricultural Lands',
        text: 'We are passionate about helping farmers transform barren lands into productive ecosystems. Our focus on sustainable farming practices ensures that we contribute positively to the environment while empowering farmers.',
    },
    {
        title: 'Transparency Without Intermediaries',
        text: 'We eliminate the need for third-party involvement, ensuring total transparency in all transactions.',
    },
    {
        title: 'Seamless Experience',
        text: "Our dedicated team works diligently to provide creative and effective solutions tailored to our clients' needs.",
    },
];

// Required by the CC BY and CC BY-SA licences. Same list as bgImgs/CREDITS.md.
const PHOTO_CREDITS = [
    { subject: 'Sunrise over paddy fields, Telangana', by: 'Mohammad Anees Qamar', licence: 'CC0', href: 'https://commons.wikimedia.org/wiki/File:Sunrise_over_paddy_fields_with_palm_trees_in_rural_Telangana,_India.jpg' },
    { subject: 'Paddy and banana, Tiruchirappalli', by: 'rajaraman sundaram', licence: 'CC BY 3.0', href: 'https://commons.wikimedia.org/wiki/File:Banana_and_rice_greens,tiruchi,tamilnadu_-_panoramio.jpg' },
    { subject: 'Rice transplanting, Kuttanad', by: 'Achuthan K V', licence: 'CC BY-SA 4.0', href: 'https://commons.wikimedia.org/wiki/File:FARMERS_ENGAGED_IN_RICE_CULTIVATION,_KUTTANAD.jpg' },
    { subject: 'Ploughing red soil', by: 'Phil Bus', licence: 'CC BY-SA 2.0', href: 'https://commons.wikimedia.org/wiki/File:Plowing_the_land_in_India_-_modern_and_traditional.jpg' },
    { subject: 'Coconut grove', by: 'Amol.Gaitonde', licence: 'CC BY-SA 3.0', href: 'https://commons.wikimedia.org/wiki/File:Area_Behind_Hindustan_Lever_BrookFields_Office_4-22-2012_6-52-46_AM.JPG' },
    { subject: 'Dairy cows', by: 'USDA', licence: 'Public domain', href: 'https://commons.wikimedia.org/wiki/File:Animals_(20110419-RD-LSC-0621).jpg' },
];

export default function AboutUs() {
    // The router doesn't scroll to #photo-credits (footer link) by itself.
    const { hash } = useLocation();
    useEffect(() => {
        if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    }, [hash]);

    return (
        <div className="page-static page-about">
            <section className="st-hero">
                <img src={heroImg} alt="" className="st-hero__img" />
                <div className="st-hero__inner ga-container">
                    <h1 className="st-hero__title">About GreenAcre</h1>
                    <p className="st-hero__lead">Your trusted partner in agricultural realty: a marketplace built for farm land, not city flats.</p>
                </div>
            </section>

            <div className="ga-container ga-page">
                <div className="st-two">
                    <article className="ga-card st-card">
                        <span className="st-card__icon" aria-hidden="true"><i className="fa-solid fa-bullseye" /></span>
                        <h2>Our mission</h2>
                        <p>
                            Unlike traditional realty portals that predominantly focus on urban properties, our mission is to bridge the gap in the agri land market,
                            providing a seamless experience for both sellers and buyers.
                        </p>
                    </article>
                    <article className="ga-card st-card">
                        <span className="st-card__icon" aria-hidden="true"><i className="fa-solid fa-seedling" /></span>
                        <h2>Our vision</h2>
                        <p>
                            A liquidity platform for agricultural lands: a pioneering agri land marketplace that makes buying and selling agricultural lands, dairy
                            farms and eco-friendly properties as easy as any other property.
                        </p>
                    </article>
                </div>

                <section className="st-section" aria-labelledby="offer-title">
                    <h2 id="offer-title" className="st-h2">What we offer</h2>
                    <ul className="st-offers">
                        {OFFERS.map((o) => (
                            <li key={o.title} className="ga-card st-offer">
                                <span className="st-card__icon" aria-hidden="true"><i className={`fa-solid ${o.icon}`} /></span>
                                <h3>{o.to ? <Link to={o.to}>{o.title}</Link> : o.title}</h3>
                                <p>{o.text}</p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="st-section" aria-labelledby="why-title">
                    <h2 id="why-title" className="st-h2">Why GreenAcre?</h2>
                    <dl className="st-why">
                        {WHY.map((w) => (
                            <div key={w.title}>
                                <dt>
                                    <i className="fa-solid fa-circle-check" aria-hidden="true" />
                                    {w.title}
                                </dt>
                                <dd>{w.text}</dd>
                            </div>
                        ))}
                    </dl>
                </section>

                <section className="st-section st-credits" aria-labelledby="photo-credits">
                    <h2 id="photo-credits" className="st-h2">Photo credits</h2>
                    <p>These photos come from Wikimedia Commons and were cropped and resized for this site.</p>
                    <ul>
                        {PHOTO_CREDITS.map((c) => (
                            <li key={c.href}>
                                <a href={c.href} target="_blank" rel="noopener noreferrer">{c.subject}</a> by {c.by} ({c.licence})
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="st-cta">
                    <div>
                        <h2>Ready to find your land?</h2>
                        <p>Browse verified listings or post your own property for free.</p>
                    </div>
                    <div className="st-cta__actions">
                        <Link to="/home" className="btn btn-light">Browse properties</Link>
                        <Link to="/property" className="btn btn-outline-light">Post a property</Link>
                    </div>
                </section>
            </div>
        </div>
    );
}
