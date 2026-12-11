import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Accordion from 'react-bootstrap/Accordion';
import { EmptyState, PageHeader, SearchBar } from '../components/ui';
import '../styles/pages/static.css';

// `text` is the searchable plain-text version of each answer.
const FAQ = [
    {
        topic: 'About GreenAcre',
        items: [
            {
                q: 'What is Green Acre?',
                text: 'Green Acre is an innovative online platform dedicated to the buying, selling, and leasing of agricultural lands, dairy farms, and eco-friendly properties. We aim to create a seamless marketplace that connects farmers and buyers, making transactions easier and more efficient.',
            },
            {
                q: 'Is Green Acre a registered company?',
                text: 'Yes, Green Acre operates under Szuper Agridigital Solutions Private Ltd, which is registered with the Registrar of Companies (ROC) under the Companies Act, 2013.',
            },
            {
                q: 'Is my information safe?',
                text: 'Yes. Passwords are stored securely hashed, never in plain text, and your contact details are only shown to logged-in users who choose to view a listing owner.',
            },
        ],
    },
    {
        topic: 'Account',
        items: [
            {
                q: 'How do I register on Green Acre?',
                text: 'Click Register, fill in your name, email, phone number and a password, then submit. You can log in straight away.',
                body: (
                    <ol>
                        <li>Click <strong>Register</strong> in the top bar.</li>
                        <li>Fill in your name, email, 10 digit phone number and a password.</li>
                        <li>Submit the form, then log in with your email and password.</li>
                    </ol>
                ),
            },
            {
                q: 'I forgot my password. What do I do?',
                text: 'On the login page choose Forgot password, enter your email and we send a 6 digit code. Enter the code, then choose a new password.',
                body: (
                    <>
                        On the <Link to="/login">login page</Link> choose <strong>Forgot password?</strong>, enter your email and we'll send you a 6 digit code.
                        Enter the code, then choose a new password.
                    </>
                ),
            },
        ],
    },
    {
        topic: 'Listing a property',
        items: [
            {
                q: 'How do I list or post a property on Green Acre?',
                text: 'Log in, click Post Property, choose the purpose and property type, fill in details, address, map location, photo and price, then submit. Your listing is subject to approval by Green Acre.',
                body: (
                    <>
                        <ol>
                            <li>Log in to your account. If you don’t have an account, please register first.</li>
                            <li>Click <strong>Post Property</strong> in the header.</li>
                            <li>Choose the purpose (sale, rent or lease) and the property type: Farm Land, Dairy Farm, Poultry Farm, Agri Industrial or Other.</li>
                            <li>Fill in the details, address and map location, then add a photo and the price.</li>
                            <li>Review everything and click <strong>Submit</strong>.</li>
                        </ol>
                        <em>Note: Your listing is subject to approval by Green Acre.</em>
                    </>
                ),
            },
            {
                q: 'Is there any fee for listing a property on Green Acre?',
                text: 'No, there is no fee for listing agricultural properties. Listing is free for all users.',
            },
        ],
    },
    {
        topic: 'Auctions',
        items: [
            {
                q: 'How do I participate in an auction on Green Acre?',
                text: 'Log in, subscribe once to unlock bidding, open a live auction, review the details and place a bid higher than the current highest bid.',
                body: (
                    <ol>
                        <li>Log in to your account.</li>
                        <li>Subscribe once to unlock bidding (a one-time lifetime subscription).</li>
                        <li>Browse the <Link to="/auctions">live auctions</Link> and open the one you’re interested in.</li>
                        <li>Review the details and bidding instructions.</li>
                        <li>Enter an amount higher than the current highest bid and submit it.</li>
                    </ol>
                ),
            },
            {
                q: 'What are the bidding increments for auction listings?',
                text: 'Bidding increments vary depending on the auction and will be specified in the auction details. Ensure you read the bidding instructions carefully before placing a bid.',
            },
            {
                q: 'Can I withdraw my bid once it has been placed?',
                text: 'Once a bid has been placed, it cannot be withdrawn. Please ensure that you are confident in your bid amount before submitting it.',
            },
        ],
    },
];

export default function Faq() {
    const [query, setQuery] = useState('');

    const groups = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return FAQ;
        return FAQ.map((g) => ({ ...g, items: g.items.filter((i) => `${i.q} ${i.text}`.toLowerCase().includes(q)) })).filter((g) => g.items.length);
    }, [query]);

    return (
        <div className="page-static page-faq ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'FAQ' }]}
                eyebrow="Help"
                title="Frequently Asked Questions"
                subtitle="Answers about accounts, listings and auctions."
            />
            <div className="st-narrow">
                <SearchBar id="faq-search" value={query} onSearch={setQuery} placeholder="Search questions" label="Search questions" />

                {groups.length === 0 ? (
                    <EmptyState icon="fa-regular fa-circle-question" title="No matching questions">
                        Try different words, or contact us below.
                    </EmptyState>
                ) : (
                    groups.map((g, gi) => (
                        <section key={g.topic} className="st-faq-group" aria-labelledby={`faq-${gi}`}>
                            <h2 id={`faq-${gi}`} className="st-faq-topic">{g.topic}</h2>
                            <Accordion defaultActiveKey={gi === 0 && !query ? '0' : undefined} alwaysOpen={!!query}>
                                {g.items.map((item, i) => (
                                    <Accordion.Item key={item.q} eventKey={String(i)}>
                                        <Accordion.Header as="h3">{item.q}</Accordion.Header>
                                        <Accordion.Body>{item.body || item.text}</Accordion.Body>
                                    </Accordion.Item>
                                ))}
                            </Accordion>
                        </section>
                    ))
                )}

                <aside className="ga-card st-help">
                    <h2>Still have questions?</h2>
                    <p>Our support team is here to help.</p>
                    <ul>
                        <li><i className="fa-solid fa-phone" aria-hidden="true" /> Toll free: <a href="tel:18999999999">1899 99 99999</a></li>
                        <li><i className="fa-regular fa-clock" aria-hidden="true" /> 9:30 AM to 6:30 PM (Mon–Sun)</li>
                        <li><i className="fa-regular fa-envelope" aria-hidden="true" /> <a href="mailto:feedback@GreenAcre.com">feedback@GreenAcre.com</a></li>
                    </ul>
                </aside>
            </div>
        </div>
    );
}
