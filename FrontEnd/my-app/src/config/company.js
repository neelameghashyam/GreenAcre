// Public contact details and social profiles.
// Everything below came with the project as a placeholder. Nothing is shown on the site until
// its `verified` flag is true, so visitors never call a fake number or open an empty profile.
// To publish one: replace the value with the real one and set verified: true.
const CONTACT = [
    { key: 'phone', icon: 'fa-solid fa-phone', label: 'Toll free', value: '1899 99 99999', href: 'tel:18999999999', verified: false },
    { key: 'hours', icon: 'fa-regular fa-clock', value: '9:30 AM to 6:30 PM (Mon–Sun)', verified: false },
    { key: 'email', icon: 'fa-regular fa-envelope', value: 'feedback@GreenAcre.com', href: 'mailto:feedback@GreenAcre.com', verified: false },
];

const SOCIAL = [
    { label: 'Facebook', icon: 'fa-brands fa-facebook-f', href: 'https://facebook.com', verified: false },
    { label: 'Twitter', icon: 'fa-brands fa-x-twitter', href: 'https://twitter.com', verified: false },
    { label: 'Instagram', icon: 'fa-brands fa-instagram', href: 'https://instagram.com', verified: false },
];

export const contactDetails = CONTACT.filter((c) => c.verified);
export const socialLinks = SOCIAL.filter((s) => s.verified);
