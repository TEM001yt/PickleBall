# PickleBall booking website – updated

This update keeps the existing React + Vite frontend and Express + MongoDB backend and adds a pickleball-only booking flow.

## Features
- Admins can add and manage any number of venue courts.
- One common price: ₹600 per court per hour.
- Players can choose a date and compare active courts in a live availability grid.
- One-hour booking blocks, with options to reserve 1–4 consecutive hours.
- Venue opening hours are currently 06:00–23:00.
- Up to four players can share each court-hour across separate bookings. The ₹600 hourly fee is split equally among confirmed players, and shares are recalculated when players join or cancel.
- Two-player groups can reserve the whole court when all four spots are open; this blocks the remaining spots and charges the full court rate.
- Admin dashboard: rename courts, activate/deactivate a court, block court time, review bookings and cancel bookings, and view registered players.
- Admins can view current-month revenue and a 12-month revenue chart, schedule multi-day tournaments that reserve all active courts for the full selected dates, and publish WhatsApp/Instagram community links.
- Tournament registration supports player self-registration with an optional partner, admin-added/editable participants, entry limits, and separate score-free solo and duo brackets. Only entries in the same division play each other; admins advance or reverse winners.
- Courts are indoor only; court location, amenities and descriptions are not collected.
- Admin accounts are stored separately and cannot create player bookings. Public player registration always creates a player account.
- Backend checks capacity transactionally so concurrent bookings cannot exceed four players per court-hour.

## 1. Backend setup
```bash
cd backend
npm install
```
Create `.env` with your MongoDB connection string and a strong `JWT_SECRET`.

```bash
npm run dev
```

In another terminal, seed the starter courts:
```bash
cd backend
node seedCourts.js
```

## 2. Create an admin account
Open `/admin/login` and choose **Sign up** to create a separate admin account. Admin signup is public and does not require a setup code. Anyone who can reach the site can create an admin account.

## 3. Frontend setup
```bash
cd frontend/website
npm install
npm run dev
```
By default, the frontend calls `http://localhost:5000`. For another backend URL, set `VITE_API_URL` in the frontend environment.

## Booking behavior
- Choose a date on **Book a Court**.
- The availability board lists remaining spaces for each court and hourly slot; full or blocked slots cannot be selected.
- Booking confirmation opens Razorpay Checkout for UPI, cards, wallets, or netbanking enabled on the merchant account. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `backend/.env`; use live credentials to collect real payments. The backend verifies Razorpay's payment signature before confirming a booking.
- Tournament events reserve every active court for every date from the selected start date through end date, inclusive, and cannot overlap existing confirmed bookings or other events.
- Players can register for open tournaments from **Events**, optionally including a partner; admins can add, edit, or remove participants and manage brackets from **Admin → Events**. Brackets show who advances, not match scores, and registration closes when the bracket is generated. Each populated division needs at least two entries before brackets can be generated.
- Community links are public so players can join the listed WhatsApp or Instagram groups.
- Select an available time on any court. The booking form checks the full selected duration again.
- If too few spaces remain for the selected group, the backend returns a conflict and asks the player to choose another time or reduce the group size.

## Important notes
- The ₹600 rate is enforced server-side as the common rate, not trusted from the browser.
- The recorded split is informational only; it does not collect or distribute payments among players.
- On backend startup, the legacy unique court/time index is removed so multiple players can share a slot. The database must support MongoDB transactions (the configured database is a replica set).
- Court operating hours are currently fixed at 06:00–23:00 in the booking API. They can be moved into an admin settings screen in a later update.
- The project still contains other pre-existing pages/features that were not redesigned in this update.
