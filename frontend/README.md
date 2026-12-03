# Rido frontend

Next.js App Router and TypeScript frontend for the Rido ride-booking API. The public site introduces the service in Dhaka. Authenticated riders book rides, drivers accept and complete them, and administrators manage accounts and review activity.

## Local setup

Use Node.js 24 LTS and npm. From this directory run:

    npm ci
    npm run dev

Open http://localhost:3000 and start the Express API in the sibling backend directory. The default API URL is http://localhost:5000/api. To change it, copy .env.example to .env.local and set NEXT_PUBLIC_API_URL before starting or building Next.js. On the backend, configure FRONTEND_ORIGIN to match the browser origin.

Register a rider to book. A driver can register through the Drive page and must be approved by an administrator before going online. The backend README describes how to provision an administrator. Credentials are entered locally.

## Commands

    npm run build
    npm start
    npm run check

The production server serves the latest successful build. The app uses Redux Toolkit and RTK Query for API data, Socket.IO for ride updates, MapLibre GL JS for maps and Tailwind CSS with component styles. Location sharing requires browser permission. The contact inquiry form is simulated.

This project is configured for local development.
## Restart this local demo

The current local demo uses the MongoDB Windows service, database `rido_local_demo`, API port 5000 and frontend port 3000. Its generated admin, driver and rider credentials are in the ignored backend file `.env.local-demo`. Keep that file private.

From `rido/backend` run:

    npm run build
    node --env-file=.env.local-demo dist/index.js

From `rido/frontend` in a second terminal run:

    npm run dev

Open http://localhost:3000. For a fresh checkout without the generated local file, follow the backend README to configure a database and seed an administrator.
