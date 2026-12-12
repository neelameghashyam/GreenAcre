# Green Acre

Welcome to **Green Acre** – a comprehensive platform for buying, selling, and leasing farmlands, dairy farms, and other agricultural properties. Green Acre includes an auction feature and offers additional tools to help users manage agricultural properties effortlessly. 🌾🚜

## 🌟 Core Features & Highlights

- 🔐 **Secure Authentication & Authorization**: 
  - User registration and login are powered by **JWT** with **role-based access control** (Admin, Moderator, and User roles), ensuring secure permissions management.
  
- 🏡 **Property Listings**: 
  - Users can post, search, and filter properties by **type**, **state**, and **district**, making it easy to find specific listings.
  
- 🎯 **Auction System**: 
  - Participate in or post properties for auction with real-time bidding functionality, all managed within the platform.

- 💳 **Payment Integration**: 
  - Seamless payment processing with **Stripe** for both auction and property transactions, ensuring security and ease.

- 🛠️ **RESTful API Backend**: 
  - Efficient and reliable backend powered by **Express.js**, managing user data, property listings, auctions, and payments.

- 🎛️ **Role-Based Access Control (RBAC)**: 
  - Role-specific permissions for creating, editing, and managing properties and auctions based on user roles.

- 🔍 **Advanced Property Search**: 
  - Refined search capabilities with filters like property **type**, **state**, and **district**, delivering accurate results.

- 📊 **State Management with Redux Tool Kit**: 
  - Smooth and interactive user experience with efficient state management for property listings, filters, and auctions.

- 📸 **Photos**: 
  - Up to 5 photos per property or auction and a cover image per article, with a gallery on the details pages.

- 💼 **Admin & Moderator Dashboards**: 
  - Comprehensive dashboards with moderation tools for managing users, properties, and auctions.

## 🎥 Green Acre Introduction Video

[![Green Acre Introduction Video](https://img.youtube.com/vi/video_id/maxresdefault.jpg)](https://github.com/user-attachments/assets/513983f4-f7e7-4406-9a5e-3781a7bc1765)



## 🛠️ Built Using

### 🚀 Frontend Stack:
- ⚛️ **React.js**: Dynamic and responsive UI for seamless user interactions.
- 📡 **Axios**: Efficient API handling for data fetching and manipulation.
- 🎨 **Bootstrap**: Mobile-friendly design with a responsive layout.
- 📊 **Chart.js**: Interactive data visualization and analytics.
- 📝 **Formik**: Simplified form management and validation.
- 🗺️ **Leaflet**: Beautiful interactive maps for geolocation and property visuals.
- 🔔 **React-Toastify**: Elegant, customizable notifications.

### 🛠️ Backend Stack:
- ⚙️ **Node.js & Express.js**: Robust server-side logic and API handling.
- 💾 **MongoDB & Mongoose**: Scalable NoSQL database with schema-based models.
- 🔐 **Bcrypt.js**: Secure password hashing to protect user credentials.
- 🌐 **CORS**: Secure cross-origin request management.
- 🔑 **JWT (JSON Web Tokens)**: Secure authentication and session management.
- 📤 **Multer**: Reads uploaded images, which are stored in MongoDB.
- 📧 **Nodemailer**: Reliable email notifications and alerts.
- 🔒 **Dotenv**: Environment variable management for sensitive configurations.


### 💳 Payment Gateway:
- **Stripe**: Secure, seamless payment processing for property transactions and auctions, ensuring safe and reliable handling of all financial transactions.

### 🛡️ Middleware:
- 🔑 **JWT (JSON Web Tokens)**: Used for secure authentication and role-based access control, protecting sensitive user data.
- 📂 **Multer**: Handles image uploads for properties, auctions and articles.

### 🖥️ Additional Tools & Features:
- 📐 **Area Converter Tool**: Easily calculate and convert area measurements for properties, helping users quickly understand property sizes.
- 🧾 **Rent Receipt Generator**: Generate automated rent receipts for property leasing, streamlining lease management.
- 📝 **Articles & Blogs**: Stay informed with insightful articles on agricultural trends, property management tips, and market updates, providing users with valuable knowledge and resources.



## 🚀 Key Contributions & Achievements

- **Platform Development**: Designed and developed a scalable platform for buying, selling, and leasing agricultural properties, with features such as user management and a robust auction system.
  
- **JWT-Based Authentication**: Led the implementation of a secure authentication system using **JWT**, enforcing **role-based access control** (RBAC) to protect sensitive features and data.

- **Stripe Payment Integration**: Integrated **Stripe** for payment processing within the auction system, ensuring secure, seamless transactions.

- **Responsive UI**: Developed a mobile-friendly and responsive user interface using **Bootstrap**, improving user engagement across devices.

- **Backend Optimization**: Troubleshot, optimized, and maintained backend code for performance and scalability, ensuring efficient data handling with **MongoDB**.

## 🚀 Getting Started

**Prerequisites:** Node.js 22, MongoDB, a Gmail account with an app password (for emails), and a Stripe test key.

### Backend

```bash
cd Backend
cp .env.example .env    # then fill in the values
npm install
npm run dev             # or: npm start
```

| Variable | Required | Purpose |
|---|---|---|
| `DB_URL` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | Long random string used to sign login tokens |
| `PORT` | no | API port (default `2002`) |
| `CLIENT_URL` | no | Frontend origin(s), comma separated; used for CORS and Stripe redirects (default: CORS allows `https://greenacre-frontend.onrender.com` and `http://localhost:3000`; Stripe redirects to `http://localhost:3000`, so **set this in production**) |
| `EMAIL_USER`, `EMAIL_APP_PASS` | for email | Gmail account and app password for OTP and auction-winner emails |
| `STRIPE_KEY` | for payments | Stripe secret key |
| `SUBSCRIPTION_AMOUNT` | no | Subscription price in INR (default `299`) |

The first account to register becomes the **admin**.

### Images

Images are stored in MongoDB, in the `images` collection, so they survive server restarts and deploys. Each property, auction and article keeps an ordered list of paths (`/api/image/<id>`); the first one is the cover.

- **Limits:** up to 5 photos per property or auction, 1 per article. JPEG, PNG, WebP or GIF. The browser shrinks photos to about 200 KB before upload; the API rejects images over 2 MB.
- **Older data:** records made before this change hold a single `file` value that points at `Backend/uploads/`. Back up the database, then move them with:

```bash
cd Backend
npm run migrate-images              # report only, changes nothing
npm run migrate-images -- --apply   # make the changes
```

Add `--fill-samples` to give sample records whose image file is missing (`seed-*.jpeg`) a photo from the app. `--clean-orphans` lists stored images that no record uses; add `--apply` to delete them.

### Frontend

```bash
cd FrontEnd/my-app
cp .env.example .env    # optional: dev defaults to http://localhost:2002, production builds to the Render backend
npm install
npm start
```

| Variable | Required | Purpose |
|---|---|---|
| `REACT_APP_API_URL` | no | Backend URL (defaults: `http://localhost:2002` in development, the Render backend in production builds) |
| `REACT_APP_LOCATIONIQ_KEY` | no | LocationIQ key: finds map coordinates from the pincode when posting a property. Without it, users place the marker by hand |

## 🛠️ Dev mode (user switcher)

For local development you can switch between accounts without logging in. A **DEV** tab on the right edge of the page (or **Ctrl+Shift+U**) opens a panel with:

- **Users:** search by name, email or role, filter by role, and click any user to become them. Recently used accounts are listed first. If an admin, moderator or user account is missing, **Create demo accounts** adds one of each (password `Demo@1234`).
- **Email:** emails the app would send (password-reset OTPs, auction results) are kept here instead of being sent.

Turn it on in both `.env` files, then restart both servers:

```bash
# Backend/.env
DEV_MODE=true
# FrontEnd/my-app/.env
REACT_APP_DEV_MODE=true
```

It can't run in production:
- The backend ignores `DEV_MODE` when `NODE_ENV=production`.
- The dev endpoints only answer requests from the same machine.
- Production builds (`npm run build`) leave the switcher's code out completely.

If `DB_URL` points at the live database, you'll be switching into real accounts, and anything you change is real. Use a local or copy database for dev mode.

## 🧪 Testing

Both suites use an in-memory MongoDB, so they never touch your real database.

**API tests** (`Backend/test/`): about 115 checks covering auth, the password-reset flow, images, listings, bidding, auction results, payments and the image migration script.

```bash
cd Backend
npm test
```

**End-to-end browser tests** (`e2e/`): drives the real frontend in headless Chromium as a visitor, user, moderator and admin, through every page and feature. Stripe and the mailer are replaced by test-only fakes, so the payment and email flows run for real. Failures save screenshots to `e2e/.output/screenshots/`.

```bash
cd e2e
npm install
npm run setup       # once: downloads Chromium
npm run build-app   # after any frontend change
npm test
```

**UI audit** (`e2e/`): opens every page as each role at desktop (1366×900) and mobile (390×844) sizes. It flags horizontal overflow, broken images, unreadable text, content outside the page background, and stray "undefined" or "NaN" text. It saves a screenshot of every page to `e2e/.output/ui/`. It uses the same build as the browser tests.

```bash
cd e2e
npm run ui-audit
```

**Dev mode test** (`e2e/`): starts the `npm start` dev server with the user switcher on, switches between roles, checks the email outbox, and checks the safety locks (dev mode off when `NODE_ENV=production`, other machines refused).

```bash
cd e2e
npm run test:dev-mode
```


## 👨‍💻 Author

- **Neelameghashyam Raya**  
  💼 [LinkedIn](https://www.linkedin.com/in/neelameghashyamraya/)

---

### 🌟 Thank you for checking out **Green Acre**! 🌿 Feel free to reach out if you have any questions or suggestions.

---

