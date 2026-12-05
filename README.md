# MoveMates

MoveMates is a marketplace where students hire other students to help them move, pack and haul. It is like Facebook Marketplace, but for moving help instead of items. Every user can post jobs and work as a helper.

## Features

- Sign in with Google
- Helper profiles: skills, vehicle, hourly rate and availability
- Post a moving job in three steps, with photos and a suggested fair price
- Browse and filter jobs by date, distance, pay, job type and vehicle needs, in a list or on a map
- Apply at the listed price or propose a different one
- Posters accept helpers, and the job fills automatically once enough are accepted
- Job tracking: Open → Helpers confirmed → In progress → Completed
- Two-way ratings and reviews after each job

## Tech stack

React 19 + Vite · React Router 7 · Node.js + Express · MongoDB + Mongoose · Google Identity Services with JWT cookies · AWS S3 · Leaflet + OpenStreetMap · Vitest + Supertest

## Run locally

Requires Node 20+.

```bash
git clone https://github.com/dhruvdoshi1811/MoveMates.git
cd MoveMates
npm install
cp .env.example .env   # fill in the values
npm run dev            # http://localhost:5173 (API on :3000)
```

| Script          | Description                               |
| --------------- | ----------------------------------------- |
| `npm run dev`   | Run the API and the React dev server      |
| `npm test`      | Run API tests (uses an in-memory MongoDB) |
| `npm run lint`  | Lint client and server                    |
| `npm run build` | Build the React app                       |
| `npm start`     | Start the production server               |
| `npm run seed`  | Load demo data                            |

## Environment variables

Set these in `.env` in the repo root (see `.env.example`).

| Variable                                                                    | Description                              |
| --------------------------------------------------------------------------- | ---------------------------------------- |
| `MONGODB_URI`                                                               | MongoDB connection string                |
| `JWT_SECRET`                                                                | Secret for signing session tokens        |
| `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID`                                | Google OAuth Web client ID               |
| `ENABLE_DEV_LOGIN`                                                          | `true` to allow test logins locally only |
| `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Photo storage                            |
| `NOMINATIM_USER_AGENT`                                                      | Address lookup                           |

## Project structure

```
client/   React app
server/   Express REST API, MongoDB models and tests
docs/     API reference and design documentation
```

API endpoints are documented in [docs/api.md](docs/api.md).
