# MoveMates API reference

Base path: `/api`. JSON in and out. Auth is the `mm_token` httpOnly cookie set by login. Browsers send it automatically (`credentials: 'include'` in `client/src/api/client.js`).

**Errors** always look like:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human readable",
    "details": [{ "path": "date", "message": "…" }]
  }
}
```

| Status | Typical codes                                |
| ------ | -------------------------------------------- |
| 400    | `VALIDATION_ERROR`, `INVALID_ID`, `BAD_JSON` |
| 401    | `UNAUTHENTICATED`, `INVALID_TOKEN`           |
| 403    | `FORBIDDEN`, `EMAIL_NOT_VERIFIED`            |
| 404    | `NOT_FOUND`                                  |
| 409    | `DUPLICATE`                                  |
| 500    | `INTERNAL_ERROR`                             |

Each owner adds their endpoints below in the same format.

---

## Auth (Dhruv)

### `POST /api/auth/google`

Log in or sign up with a Google ID token from Google Identity Services. Any Google account works.

Body: `{ "credential": "<Google ID token>" }`

`200` → the user (below) and sets the `mm_token` cookie (httpOnly, SameSite=Lax, Secure in production, 7 days).
Errors: `400 VALIDATION_ERROR` (missing credential), `401 INVALID_TOKEN`, `403 EMAIL_NOT_VERIFIED`.

```json
{
  "id": "6b145f95c50725024548b867",
  "email": "priya@example.com",
  "name": "Priya S.",
  "avatarUrl": "https://lh3.googleusercontent.com/…",
  "role": "both",
  "onboarded": false,
  "helperProfile": {
    "skills": [],
    "vehicle": "none",
    "availability": { "days": [], "preferredHours": "" },
    "bio": ""
  },
  "ratingAsHelper": { "avg": 0, "count": 0 },
  "ratingAsPoster": { "avg": 0, "count": 0 },
  "jobsCompleted": 0,
  "createdAt": "2026-12-05T19:01:41.369Z",
  "updatedAt": "2026-12-05T19:01:41.369Z"
}
```

### `GET /api/auth/me`

`200` → current user (same shape). `401 UNAUTHENTICATED` if not logged in.

### `POST /api/auth/logout`

`204`, clears the cookie. Safe to call when already logged out.

### `POST /api/auth/dev-login` _(local development only)_

Body: `{ "email": "poster@dev.local", "name": "Dev Poster" }` → `200` user + cookie.
Returns `404` unless `ENABLE_DEV_LOGIN=true` **and** `NODE_ENV` is not `production`.

## Misc (Dhruv)

### `GET /api/health`

`200 { "ok": true }`. Render health check.

### `GET /api/stats`

Public. Landing-page numbers; each can be `null` when there's no data yet.

```json
{ "openJobs": 142, "typicalHourlyRate": 18, "averageHelperRating": 4.8 }
```

---

<!-- Soham: users, uploads, jobs (create/edit/cancel), price suggestion -->

<!-- Atharva: jobs feed + detail, offers (apply/withdraw/mine) -->

<!-- Anshul: my posted jobs, offers accept/decline, start/complete, reviews, notifications -->
