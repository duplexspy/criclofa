# CricScore

Cricket scorecard manager website source.

## Run locally

1. Install Node.js and npm (or Bun).
2. Copy `.env.example` to `.env` and fill in your Lovable Cloud project URL, publishable key, and project ID. These connection settings are intentionally not included in this source archive.
3. Install dependencies with `npm install` (or `bun install`).
4. Start the development website with `npm run dev` (or `bun run dev`).

The scorecard data is stored in Lovable Cloud. Database migration files are included under `supabase/migrations`. Do not commit your `.env` file.
