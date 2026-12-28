# Cin👁Ma (`cineyema`)

**Know the space before you enter it.**

A 3D accessible cinema explorer and seat-booking demo built with React 19, Vite, Three.js (`@react-three/fiber` + `@react-three/drei`), Tailwind CSS, Zustand, Express, and Google Gemini.

## Quick start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a `.env` file from `.env.example`:
   ```bash
   cp .env.example .env
   ```

3. Add your Gemini API key and choose a Gemini Flash model in `.env`:
   ```env
   GEMINI_API_KEY=your_google_ai_studio_key
   GEMINI_MODEL=gemini-2.5-flash
   HOLD_SECONDS=600
   PORT=8787
   ```
   Set `GEMINI_MODEL` to any current Gemini Flash model available in your Google AI Studio account (for example `gemini-2.5-flash`). The key is only ever read on the Express server and is never included in the browser bundle.

4. Run frontend and backend together:
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173`. Vite proxies `/api` requests to Express on port `8787`.

## Commands

- `npm run dev` — Run Express API and Vite dev server together
- `npm test` — Run Vitest acceptance tests (`shared/rating.test.ts`, verifying all Section 14 tables)
- `npm run build` — Type-check and build the production bundle into `dist/`
- `npm start` — Run the Express server, serving both `dist/` and `/api` from one URL (`http://localhost:8787`)

## Testing the AI agent

1. Make sure `GEMINI_API_KEY` and `GEMINI_MODEL` are set in `.env` and restart `npm run dev`.
2. Open the app, click **Explore Theatre** (or **Find My Seat**).
3. Try these prompts in the Seat Assistant:
   - `"I need two adjacent seats near the exit under 700 rupees."` → highlights **H5, H6** at **Rs 640**
   - `"Two tickets for tonight, centre view, under Rs 700."` → highlights **H7, H8** at **Rs 640**
   - `"Mummy ko ghutne mein dard hai, do ticket"` → highlights step-free **J7, J8** at **Rs 640** (fair access VIP price)
   - `"I use a wheelchair and need a companion seat"` → highlights **J3, J4** at **Rs 640**
4. If `GEMINI_API_KEY` or `GEMINI_MODEL` is not set, the chat panel displays setup instructions and disables chat while all quick toggles, comfort needs, Seat View, ratings, holds, and Read/Listen modes continue to work.

## Testing holds & expiry

- Open two browser windows at `http://localhost:5173`. Hold H7 and H8 in window 1; window 2 shows them as purple (Held) and blocks holding them with a `409` conflict message.
- To test fast expiry, set `HOLD_SECONDS=20` in `.env` and restart. After 20 seconds, the hold expires everywhere and cannot be confirmed (`410`).

## Honest limits

- Hall layout, availability, visitor ratings, and pay-later bookings are simulated in memory on a single server instance.
- Ratings are deterministic estimates, not a formal acoustic or ergonomic standard.
- Accessibility has not yet been tested with disabled users; that is the immediate next step.
