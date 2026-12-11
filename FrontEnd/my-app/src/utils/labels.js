// Display labels for the values stored by the backend.

export const PROPERTY_TYPES = ['Farm Land', 'Dairy Farm', 'Poultry Farm', 'Agri Industrial', 'Other'];

export const PURPOSES = {
    sale: 'For Sale',
    rent: 'For Rent',
    lease: 'For Lease',
};

export const OWNERSHIP = {
    owned: 'Owned',
    leased: 'Leased',
};

export const UNITS = {
    'sq ft': 'Square feet',
    acres: 'Acres',
    hectares: 'Hectares',
    'sq meters': 'Square meters',
};

export const AUCTION_CATEGORIES = {
    realEstate: 'Real Estate',
    farmMachinery: 'Farm Machinery',
    livestock: 'Livestock',
    other: 'Other',
};

export const ARTICLE_CATEGORIES = {
    news: 'News',
    blog: 'Blog',
    opinion: 'Opinion',
    research: 'Research',
};

export const ROLE_LABELS = {
    admin: 'Admin',
    moderator: 'Moderator',
    user: 'User',
};

export const auctionCategoryLabel = (value) => AUCTION_CATEGORIES[value] || value || 'Other';
export const purposeLabel = (value) => PURPOSES[value] || value || '';
