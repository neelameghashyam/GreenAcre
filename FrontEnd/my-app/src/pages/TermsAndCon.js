import '../styles/pages/static.css';
import { PageHeader } from '../components/ui';

// Text is unchanged from the original page; only the layout is new.
const SECTIONS = [
    {
        title: 'Acceptance of Terms',
        text: 'By using Green Acre, you confirm that you accept these Terms and Conditions and that you agree to comply with them. If you do not agree with any part of these terms, you must not use our services.',
    },
    {
        title: 'Definitions',
        items: [
            [<strong key="k">“Green Acre”</strong>, ' refers to the online platform operated by Szuper Agridigital Solutions Private Ltd for the buying, selling, and leasing of agricultural lands, dairy farms, and eco-friendly properties.'],
            [<strong key="k">“User”</strong>, ' refers to any individual or entity using our platform to list, buy, sell, or auction properties.'],
            [<strong key="k">“Property Listings”</strong>, ' refers to the advertisements or postings made by users regarding available properties for sale or lease.'],
            [<strong key="k">“Auction Listings”</strong>, ' refers to properties listed for auction on our platform.'],
        ],
    },
    {
        title: 'Property Listings',
        items: [
            'Users may list their properties for sale or lease on Green Acre.',
            'All property listings must be accurate and not misleading. Users are responsible for the content and legality of their listings.',
            'Green Acre reserves the right to review, approve, or reject any property listings at our discretion.',
        ],
    },
    {
        title: 'Auction Services',
        items: [
            'Green Acre provides auction services for properties listed on our platform.',
            'Users wishing to auction their properties must submit their auction listings in accordance with our guidelines.',
            'All auction listings will be subject to our review and approval.',
        ],
    },
    {
        title: 'Bidding Process',
        items: [
            'Users participating in auctions must register on Green Acre and agree to these Terms and Conditions.',
            'Bids must be placed through the auction interface provided on our platform.',
            'Once a bid is submitted, it cannot be withdrawn or altered.',
            'The highest bid at the end of the auction period will be deemed the winning bid.',
        ],
    },
    {
        title: 'Payment Terms',
        items: [
            [<strong key="k">Transaction Fees:</strong>, ' Green Acre may charge transaction fees for successful property sales or auctions, which will be disclosed prior to the completion of the transaction.'],
            [<strong key="k">Payment Methods:</strong>, ' Payments for property transactions must be made through the designated payment methods outlined on our platform.'],
            [<strong key="k">Payment Security:</strong>, ' We take reasonable measures to protect your payment information, but we cannot guarantee the absolute security of your data.'],
            [<strong key="k">Refund Policy:</strong>, ' All payments made are non-refundable unless otherwise specified in our policies.'],
        ],
    },
    {
        title: 'User Responsibilities',
        items: [
            'Users must maintain the confidentiality of their account information and are responsible for all activities that occur under their account.',
            'Users must comply with all applicable laws and regulations related to property transactions, including but not limited to land use and ownership laws.',
        ],
    },
    {
        title: 'Limitation of Liability',
        text: 'Green Acre is not liable for any direct, indirect, incidental, or consequential damages resulting from the use of our services or the inability to access our platform. We do not guarantee the accuracy or completeness of any property listings or auction information.',
    },
    {
        title: 'Changes to Terms',
        text: 'Green Acre reserves the right to modify these Terms and Conditions at any time. Any changes will be effective immediately upon posting on our website. Your continued use of the platform after any changes constitutes your acceptance of the new terms.',
    },
    {
        title: 'Governing Law',
        text: 'These Terms and Conditions are governed by the laws of [Insert Jurisdiction]. Any disputes arising out of or related to these terms will be resolved in the appropriate courts of that jurisdiction.',
    },
    {
        title: 'Contact Information',
        text: 'For any questions regarding these Terms and Conditions, please contact our support team at Green Acre.',
    },
];

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export default function TermsAndCon() {
    return (
        <div className="page-static page-terms ga-container ga-page">
            <PageHeader
                breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Terms' }]}
                eyebrow="Legal"
                title="Terms and Conditions for Green Acre"
                subtitle="Welcome to Green Acre! These Terms and Conditions govern your use of our services, including property listings and auction services. By accessing or using our platform, you agree to comply with and be bound by these terms."
            />
            <div className="st-legal">
                <nav className="st-toc" aria-label="Contents">
                    <span className="st-toc__title">Contents</span>
                    <ol>
                        {SECTIONS.map((s) => (
                            <li key={s.title}>
                                <a href={`#${slug(s.title)}`}>{s.title}</a>
                            </li>
                        ))}
                    </ol>
                </nav>
                <div className="st-legal__body">
                    {SECTIONS.map((s, i) => (
                        <section key={s.title} id={slug(s.title)} className="st-legal__section" aria-labelledby={`${slug(s.title)}-h`}>
                            <h2 id={`${slug(s.title)}-h`}>
                                <span className="st-legal__num">{i + 1}.</span> {s.title}
                            </h2>
                            {s.text && <p>{s.text}</p>}
                            {s.items && (
                                <ul>
                                    {s.items.map((item, j) => (
                                        <li key={j}>{item}</li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    ))}
                </div>
            </div>
        </div>
    );
}
