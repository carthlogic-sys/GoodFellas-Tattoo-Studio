# Aurelia Ink Studio – local setup

1. Install Node.js 18+ (https://nodejs.org, choose LTS)
2. Open a terminal in this folder and run:
       npm install
3. Create a free Firebase project (see steps below) and paste its keys into the `.env` file
4. Run:
       npm run dev
5. Open http://localhost:5173

## Firebase setup (needed so bookings/admin changes save)
1. Go to https://console.firebase.google.com -> Add project
2. Build -> Authentication -> Get started -> Sign-in method -> enable **Anonymous**
3. Build -> Firestore Database -> Create database -> **Start in test mode**
4. Project settings (gear icon) -> Your apps -> Web (</>) -> register app -> copy the config values into `.env`
5. Restart `npm run dev` after editing `.env`

Admin page demo passcode: AURELIA2026

## Structure
index.html        page shell + Google Fonts
src/index.css     Tailwind import + custom fonts/scrollbar CSS
src/firebase.ts   Firebase initialisation (reads .env)
src/data.ts       default artists, services, portfolio, FAQs...
src/App.tsx       all pages/components
src/main.tsx      React entry point
