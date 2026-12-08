# Domestik

[![CI](https://github.com/Jvagarinho/Domestik/actions/workflows/ci.yml/badge.svg)](https://github.com/Jvagarinho/Domestik/actions/workflows/ci.yml)

<p align="center">
  <img src="public/logo.png" alt="Domestik Logo" width="120">
</p>

<p align="center">
  <strong>Professional Service Management for Domestic Workers</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#demo">Demo</a> •
  <a href="#installation">Installation</a> •
  <a href="#usage">Usage</a> •
  <a href="#tech-stack">Tech Stack</a>
</p>

---

## Overview

**Domestik** is a comprehensive web application designed for domestic service professionals to efficiently manage their clients, track work hours, monitor earnings, and visualize financial performance through intuitive dashboards and analytics.

Built with modern web technologies and a focus on user experience, Domestik helps service providers stay organized and gain valuable insights into their business operations.

## Features

### 📊 Dashboard & Analytics
- **Monthly Overview**: Track earnings, hours worked, and service count for the current month
- **Visual Charts**: Beautiful line charts showing earnings evolution throughout the year
- **Year-over-Year Comparison**: Compare current year performance with previous year
- **Month-over-Month Analysis**: Visualize growth trends with intuitive bar charts

### 👥 Client Management
- **Client Profiles**: Store and manage client information with custom color coding
- **Service History**: Complete record of all services provided to each client
- **Performance Metrics**: View total earnings, hours worked, and service count per client
- **Archive Functionality**: Keep your client list organized by archiving inactive clients
- **Account Association**: Link a manually created client to an account that registered in the app, so they see their own data (one account ↔ one client, admin-only, atomic in the database)

### 📝 Service Tracking
- **Quick Entry**: Easily log new services with date, client, hours worked, and hourly rate
- **Automatic Calculations**: Instant total calculation based on hours and rate
- **Edit & Delete**: Modify or remove entries as needed
- **Filter & Search**: Filter services by date range, client, or value
- **Export Reports**: CSV for Excel/Sheets and print-ready PDF (A4), respecting the active filters

### 📅 Appointments (Scheduling)
- **Admin schedules for anyone**: date, time (optional), subject, notes and status for any client
- **Clients schedule their own**: an account associated with a client can create, edit and cancel its own appointments
- **Strict visibility**: the admin sees every appointment of the instance, each account sees only its own - enforced by database RLS, not by the frontend
- **Confirmation workflow**: requests start as *Pending*; only an admin can confirm or cancel them (a trigger blocks self-confirmation)
- **Day-by-day agenda**: appointments grouped by day with client and status filters

### 🎨 User Experience
- **Multi-language Support**: Full support for English and Portuguese (PT/EN toggle)
- **Responsive Design**: Full desktop and mobile layout, verified down to 320 px (see below)
- **Dark/Light Mode**: Comfortable viewing in any lighting condition
- **Demo Mode**: Try the app with sample data without creating an account

### 📱 Mobile Layout
The mobile layout was verified in a real browser at 375 px and 320 px:

- **Headers wrap, never collide**: the app name and page titles (History, Clients, Users, Appointments) push their action buttons onto their own row instead of squeezing them against the title
- **Bottom navigation pinned**: the tab bar sticks to the bottom of the screen while you scroll, with compact labels that truncate instead of overlapping their neighbours
- **Dashboard reflows**: the monthly stats drop from three columns to two on narrow screens so large figures never overflow their cards
- **Cards stay inside their box**: client, history and appointment rows move their actions (Edit, Archive, Confirm...) to a second row when space is tight and ellipsize long client names - no button ever spills past the card edge
- **Full-screen dialogs**: forms and confirmation modals cover the entire viewport on mobile and scroll internally, wherever the page is scrolled to
- **Touch targets**: action buttons keep a minimum 44 px touch area

### 🔐 Security & Privacy
- **Secure Authentication**: Powered by Supabase Auth
- **Data Isolation**: Regular accounts only see their own data; the instance admin (the account that installed the app) sees everything - enforced with Postgres Row Level Security
- **Role-based Access**: The first account becomes admin; new accounts start view-only until an admin promotes them from the **Users** page

## Demo

Try Domestik instantly with our demo mode! Click the **Demo** button in the header to load the app with sample data showcasing all features.

## Installation

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Supabase account (for backend)

### Quick Start

1. **Clone the repository**
```bash
git clone https://github.com/Jvagarinho/Domestik.git
cd Domestik
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment variables**
Copy the example file and fill in your Supabase credentials:
```bash
cp .env.example .env
```
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

4. **Create the database schema**
Open your Supabase project → **SQL Editor** and run:
- `supabase_schema.sql` for a brand-new project
- `supabase_migration_roles.sql` if the project already has data (adds the admin/viewer roles)
- `supabase_migration_appointments.sql` if the project already exists and does not have the appointments feature yet

All scripts are idempotent - re-run them after updating the app to pick up
the latest features, roles and RLS policies.

5. **Run the development server**
```bash
npm run dev
```

6. **Build for production**
```bash
npm run build
```

7. **Run the tests**
```bash
npm test          # single run
npm run test:watch # watch mode
python3 scripts/check_sql.py  # valida a sintaxe dos .sql (requer: pip install pglast)
```

## Usage

### Getting Started
1. Create an account or log in
2. Add your first client in the Clients section
3. Start logging services in the Overview page
4. Schedule upcoming appointments in the Appointments page
5. View your analytics in the Charts section

### Roles
This is a self-hosted, single-instance app: whoever installs it (the first account to sign up) is the **admin** who runs the business, and everyone else who registers is a regular account.

- **Admin** – full access: sees and edits every client, service, appointment and account in the instance, registers data on behalf of any user and promotes/demotes accounts from the **Users** page
- **Viewer / regular account** – read-only for services and clients: can browse its own data and, once associated with a client, schedule its own appointments; every other write is rejected at the database level (RLS)

The first account created in a fresh database becomes admin automatically. Promote other accounts from the **Users** page (admin only).

**Scope selector**: admins get a *User: All users / [account]* selector above the dashboard, clients and charts. It defaults to **All users** (the whole business) and can be narrowed to a single account; regular accounts never see it because their data is always only their own.

### Associating a client with a registered account

Not every client will register in the app (age, preference, ...). A manually
created client can be linked to an account later, from the **Clients** page:

1. As admin, find the client and click **Associate**
2. Pick the account from the dropdown (only accounts that are not linked to
   another client yet are listed; your own account is never listed)
3. Confirm - the client **and all services already recorded for them** become
   visible to that account, and future services for that client automatically
   belong to it

To undo, open **Associate** again and click **Disassociate** - ownership
returns to your account. The operation runs as a single atomic database
function (`link_client_account`), so a client is never left half-linked, and
one account can only ever be linked to one client.

### Appointments

Open the **Appointments** page to schedule upcoming work:

1. **As admin**, click **New Appointment** and pick the client, date, time,
   subject and notes - the appointment is created on the account of that
   client (when it has one), so the client sees it straight away
2. **As a client account** (associated with a client), click **New
   Appointment** to request one for yourself - it is created as *Pending*
3. The admin confirms or cancels from the status selector on each card;
   only admins can move an appointment to *Confirmed* (enforced by a
   database trigger, so it cannot be bypassed from the browser)

Visibility is enforced by RLS: the admin sees every appointment of the
instance, each account sees only its own. Clients are never able to read
another account's appointments, even by querying the API directly.

### Navigation
- **Overview**: Dashboard with current month statistics and service history
- **Clients**: Manage your client list and view individual client performance
- **Charts**: Visual analytics showing earnings trends and comparisons
- **Appointments**: Agenda of upcoming appointments (admins see the whole instance, each account sees only its own)
- **Users**: Admin-only page to approve or revoke admin access (admins only)

### Demo Mode
Perfect for exploring the app before committing:
- Click the **Demo** button in the header
- Browse all features with realistic sample data
- Toggle demo mode off to return to your real data

## Tech Stack

- **Frontend**: React 19 + TypeScript
- **Build Tool**: Vite 7
- **Styling**: CSS3 with CSS Variables
- **Backend**: Supabase (PostgreSQL + Auth)
- **Charts**: Custom SVG-based charting components
- **Date Handling**: date-fns
- **Icons**: Lucide React
- **State Management**: React Hooks
- **Testing**: Vitest + Testing Library
- **CI**: GitHub Actions (lint · test · build)

## Project Structure

```
Domestik/
├── src/
│   ├── components/       # React components
│   ├── hooks/           # Custom React hooks
│   ├── lib/             # Utility functions & demo data
│   ├── types/           # TypeScript type definitions
│   ├── i18n.tsx         # Internationalization
│   └── App.tsx          # Main application
├── public/              # Static assets
└── ...
```

## Contributing

We welcome contributions! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## Roadmap

- [x] Export data to PDF/Excel (CSV spreadsheet + print-to-PDF with A4 layout)
- [x] Appointment scheduling (admin and clients, isolated by RLS)
- [ ] Recurring service scheduling
- [ ] Invoice generation
- [ ] Multi-currency support
- [ ] Mobile app (React Native)

## License

This project is licensed under the MIT License.

## Support

For support, email iteriotech@gmail.com or open an issue on GitHub.

---

<p align="center">
  <strong>Built with ❤️ by IterioTech</strong>
</p>

<p align="center">
  <a href="https://iteriotech.com">iteriotech.com</a>
</p>

<p align="center">
  <em>Building the future of application development, one iteration at a time.</em>
</p>
