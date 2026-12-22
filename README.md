# FormulaX Tasks — ATF Warmup To-Do List Web App

**Live App:** https://formulax-todo-warmup.vercel.app

A multi-list, authenticated To-Do List web application built by Team FormulaX for the ATF AI Challenge warmup exercise.

## Features Built
- Authentication & Route Protection: Email/password sign-up, login, logout, persistent cookie sessions, inline error validation, and server-side redirects for unauthenticated visitors.
- Multiple Lists: Create, rename, and delete lists (with delete confirmation modal), plus live badges showing the open-item count for every list.
- Task Management: Add, inline edit, toggle done/not done (completed items styled with strikethrough and sorted to the bottom), and delete tasks.
- Usability Extras: All / Open / Done filter tabs, Clear Completed button, responsive mobile and desktop layout, and one-click Demo Account access.
- Data Persistence & Security: Server-persisted in Supabase PostgreSQL with Row-Level Security (RLS) so users can never view or modify another user's lists or items.

## Tech Stack & Hosting
- Frontend & Server Framework: Next.js (App Router, TypeScript), Tailwind CSS, Lucide Icons
- Auth & Database: Supabase Auth + PostgreSQL with Row-Level Security (RLS)
- Hosting: Vercel (HTTPS)

## Pre-Seeded Test Account
- Email: demo@formulax-warmup.app
- Password: FormulaXDemo2026!
- You can also click "Try Demo Account (Instant Access)" directly on the login page.

## Local Setup Instructions
1. Clone the repository:
    git clone https://github.com/Sulaiman-David/formulax-todo-warmup.git
    cd formulax-todo-warmup
2. Install dependencies:
    npm install
3. Copy .env.example to .env.local and add your Supabase project URL and publishable/anon key:
    cp .env.example .env.local
4. In Supabase, turn OFF "Confirm email" under Authentication -> Sign In / Providers -> Email, and create the lists and items tables with RLS enabled.
5. Start the development server:
    npm run dev

## Known Issues / Future Improvements
- Task due dates, priority tags, and drag-and-drop ordering are planned for future iterations.
