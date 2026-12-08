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

## Users (Soham)

### `PUT /api/users/me`

Save your own profile. Every field is optional, so send only what changed. Always sets `onboarded: true`, which means `{}` is "Skip for now". Unknown fields (email, ratings…) are ignored.

```json
{
  "role": "helper",
  "helperProfile": {
    "skills": ["packing", "lifting"],
    "vehicle": "suv",
    "hourlyRate": 20,
    "availability": { "days": ["Sa", "Su"], "preferredHours": "Mornings" },
    "bio": "Junior in CS with an SUV."
  }
}
```

`role`: `poster | helper | both` · `skills`: `packing | lifting | assembly | driving` · `vehicle`: `none | sedan | suv | truck` · `hourlyRate`: 1–200 or `null` · `days`: `M T W Th F Sa Su` · `bio` ≤ 500 chars.

`200` → your full user (same shape as `/auth/me`). Errors: `400 VALIDATION_ERROR`, `401`.

### `GET /api/users/:id`

`200` → public profile: the user object **without** `email`. Errors: `400 INVALID_ID`, `401`, `404 USER_NOT_FOUND`.

## Uploads (Soham)

### `POST /api/uploads/presign`

Body: `{ "contentType": "image/jpeg", "size": 812345 }`. `contentType` is `image/jpeg | image/png | image/webp`; `size` (bytes) is optional, max 5 MB.

```json
{
  "uploadUrl": "https://<bucket>.s3.us-east-2.amazonaws.com/jobs/<userId>/<uuid>.jpg?X-Amz-Signature=…",
  "fileUrl": "https://<bucket>.s3.us-east-2.amazonaws.com/jobs/<userId>/<uuid>.jpg"
}
```

Then `PUT` the file to `uploadUrl` within 5 minutes with the **same** `Content-Type` header, and save `fileUrl` in the job's `photos`. The client helper `uploadPhoto(file)` in `client/src/api/uploads.js` does both.
Errors: `400 VALIDATION_ERROR`, `401`, `503 UPLOADS_NOT_CONFIGURED`.

## Jobs: create, edit, cancel, price (Soham)

### `POST /api/jobs`

```json
{
  "title": "Studio move-out: Green St to Urbana",
  "type": "full_move",
  "date": "2027-05-15T15:00:00.000Z",
  "estimatedHours": 3,
  "helpersNeeded": 2,
  "pickup": { "address": "1010 W Green St, Urbana", "floor": 3, "access": "stairs" },
  "dropoff": { "address": "501 E Daniel St, Champaign", "access": "ground" },
  "items": [{ "name": "Boxes", "quantity": 12 }, { "name": "Desk" }],
  "photos": ["https://<bucket>.s3.us-east-2.amazonaws.com/jobs/<userId>/<uuid>.jpg"],
  "vehicleNeeded": true,
  "budgetPerHelper": 60,
  "notes": "Buzz apt 3B"
}
```

Rules: `type` is `packing | loading | hauling | full_move`; `date` must be in the future; `estimatedHours` 0.5–12; `helpersNeeded` 1–6; `budgetPerHelper` > 0; `access` is `ground | elevator | stairs`; up to 6 photos (https URLs). Both addresses are geocoded on the server (Nominatim, Champaign County only) and stored as `location: { type: 'Point', coordinates: [lng, lat] }`.

`201` → the job (`status: "open"`, `poster`, `acceptedHelpers: []`, `id`, timestamps).
Errors: `400 VALIDATION_ERROR` (`details[].path`, e.g. `date`), `400 ADDRESS_NOT_FOUND` (`details[0].path` is `pickup.address` or `dropoff.address`), `401`, `503 GEOCODER_UNAVAILABLE`.

### `PATCH /api/jobs/:id`

Poster only, while the job is `open`. Body: any subset of the `POST` fields. `pickup`/`dropoff` must be sent whole; the address is only re-geocoded if it changed.
`200` → the updated job. Errors: `400 VALIDATION_ERROR`, `400 HELPERS_BELOW_ACCEPTED`, `403 FORBIDDEN`, `404 JOB_NOT_FOUND`, `409 JOB_NOT_EDITABLE`, `409 JOB_CHANGED`.

### `DELETE /api/jobs/:id`

Poster only, while `open` or `confirmed`. This is a soft cancel: the job becomes `cancelled`, pending offers become `declined`, and every helper with a pending or accepted offer gets a `job_cancelled` notification.
`200` → the cancelled job. Errors: `400 INVALID_ID`, `403 FORBIDDEN`, `404 JOB_NOT_FOUND`, `409 JOB_NOT_CANCELLABLE`.

### `GET /api/jobs/price-suggestion`

Query: `hours` (required, 0.5–12), `helpers` (default 1), `stairsFloors` (default 0), `vehicleNeeded` (`1`/`0`), `date` (ISO, optional).

Formula: `perHour = 18 + 2 × min(stairsFloors, 4) + (vehicle ? 4 : 0) + (peak week ? 3 : 0)`, `perHelper = round(perHour × hours)`, range ±$5. Peak weeks are May 1–20 and Aug 10–31 (Champaign time).

```json
{
  "low": 88,
  "high": 98,
  "perHour": 31,
  "perHelper": 93,
  "total": 186,
  "peakWeek": true,
  "reason": "Based on 3 hrs, 3 flights of stairs, a vehicle and move-out week demand."
}
```

Errors: `400 VALIDATION_ERROR`, `401`.

## Jobs: feed and detail (Atharva)

### `GET /api/jobs`

The helper feed: only `open` jobs that start in the future, never your own.

| Query         | Default   | Meaning                                                                 |
| ------------- | --------- | ----------------------------------------------------------------------- |
| `dateRange`   | `all`     | `today` (until midnight, Champaign time), `week` (next 7 days) or `all` |
| `types`       | –         | Comma-separated job types, e.g. `packing,hauling`                       |
| `vehicle`     | `0`       | `1` = only jobs that need a vehicle                                     |
| `maxDistance` | –         | Miles from `lat`/`lng` to the pickup (max 100)                          |
| `minPay`      | –         | Minimum `$ / hr` (`budgetPerHelper / estimatedHours`)                   |
| `lat`, `lng`  | campus    | Search origin. Default `40.1092, -88.2272`                              |
| `sort`        | `soonest` | `soonest`, `pay` (highest $/hr first) or `distance`                     |
| `page`        | `1`       |                                                                         |
| `pageSize`    | `20`      | 1–50                                                                    |

```json
{
  "items": [
    {
      "id": "6b1a…",
      "title": "Studio move-out on Green St",
      "type": "full_move",
      "date": "2026-12-12T16:00:00.000Z",
      "estimatedHours": 3,
      "helpersNeeded": 2,
      "pickup": {
        "address": "1010 W Green St, Urbana",
        "floor": 3,
        "access": "stairs",
        "location": { "type": "Point", "coordinates": [-88.22, 40.11] }
      },
      "dropoff": {
        "address": "201 N Goodwin Ave, Urbana",
        "floor": 0,
        "access": "ground",
        "location": { "type": "Point", "coordinates": [-88.22, 40.11] }
      },
      "vehicleNeeded": true,
      "budgetPerHelper": 60,
      "status": "open",
      "poster": {
        "id": "6b14…",
        "name": "Priya S.",
        "avatarUrl": "…",
        "ratingAsPoster": { "avg": 4.8, "count": 12 },
        "jobsCompleted": 3
      },
      "distanceMiles": 0.7,
      "payPerHour": 20,
      "spotsFilled": 1
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 20
}
```

Errors: `400 VALIDATION_ERROR` (e.g. unknown job type), `401`.

### `GET /api/jobs/:id`

Any logged-in user. Returns the full job plus:

- `poster`: `{ id, name, avatarUrl, ratingAsPoster, jobsCompleted, jobsPosted }` (no email)
- `payPerHour`, `spotsFilled`
- `isOwner`: `true` when you posted it
- `myOffer`: your offer on this job (any status, including `withdrawn`), or `null`

Errors: `400 INVALID_ID`, `401`, `404 JOB_NOT_FOUND`.

## Offers: helper side (Atharva)

### `POST /api/offers`

Body: `{ "jobId": "6b1a…", "price": 75, "message": "Happy to help!", "hasVehicle": true, "canDoStairs": true }`. Only `jobId` is required. `price` is whole dollars (1–5000) and defaults to the job's `budgetPerHelper`. `message` ≤ 500 chars.

`isCounterOffer` is `true` when `price` differs from the budget. The poster gets an `offer_received` notification linking to `/my-jobs/:id`. A helper who withdrew can apply again: the same offer goes back to `pending` with the new details.

`201` → the offer:

```json
{
  "id": "6b1c…",
  "job": "6b1a…",
  "helper": "6b15…",
  "price": 75,
  "isCounterOffer": true,
  "message": "Happy to help!",
  "hasVehicle": true,
  "canDoStairs": true,
  "status": "pending",
  "createdAt": "…",
  "updatedAt": "…"
}
```

Errors: `400 VALIDATION_ERROR`, `400 OWN_JOB`, `400 JOB_NOT_OPEN`, `401`, `404 JOB_NOT_FOUND`, `409 ALREADY_APPLIED`.

### `GET /api/offers/mine`

Your applications, newest first. Each offer has a `job` summary: `id, title, type, date, estimatedHours, helpersNeeded, budgetPerHelper, vehicleNeeded, status, pickup.address, dropoff.address, spotsFilled, payPerHour, poster { id, name, avatarUrl }`.

`200` → `{ "items": [ { …offer, "job": { … } } ], "total": 2, "page": 1, "pageSize": 2 }`. Errors: `401`.

### `POST /api/offers/:id/withdraw`

Only the helper who applied, only while `pending`. `200` → the offer with `status: "withdrawn"`.
Errors: `400 INVALID_ID`, `401`, `403 FORBIDDEN`, `404 OFFER_NOT_FOUND`, `409 OFFER_NOT_PENDING`.

## Poster dashboard and job tracking (Anshul)

People in these responses use the same public summary: `{ id, name, avatarUrl, ratingAsHelper, ratingAsPoster, jobsCompleted, vehicle, skills }` (never email).

### `GET /api/jobs/mine/posted`

Your posted jobs grouped by status. Active groups are soonest first; `completed` and `cancelled` are newest first. Each job is the full job (without `acceptedHelpers`) plus `applicantCount` (pending offers), `spotsFilled` and `payPerHour`.

```json
{
  "groups": {
    "open": [
      {
        "id": "6b1a…",
        "title": "Studio move-out",
        "status": "open",
        "helpersNeeded": 2,
        "applicantCount": 3,
        "spotsFilled": 1,
        "payPerHour": 20,
        "…": "…"
      }
    ],
    "confirmed": [],
    "in_progress": [],
    "completed": [],
    "cancelled": []
  },
  "total": 1
}
```

Errors: `401`.

### `GET /api/jobs/:id/offers`

Poster only. Applicants for the job, oldest first. Withdrawn offers are hidden. Each offer has `helper` as a person summary.

`200` → `{ "items": [ { …offer, "helper": { "id": "…", "name": "Arjun K.", "vehicle": "suv", … } } ], "total": 3, "page": 1, "pageSize": 3 }`.
Errors: `400 INVALID_ID`, `401`, `403 FORBIDDEN`, `404 JOB_NOT_FOUND`.

### `GET /api/jobs/:id/crew`

The poster and accepted helpers only. Used by the helper's `CrewPanel` on `/jobs/:id` and by the review page. `price` is included only for the poster, and for the viewer's own entry. `reviewedByMe` lists the user ids the viewer has already reviewed on this job.

```json
{
  "job": { "id": "6b1a…", "title": "Studio move-out", "status": "completed", "date": "…" },
  "viewerRole": "helper",
  "poster": { "id": "6b14…", "name": "Priya S.", "…": "…" },
  "helpers": [{ "id": "6b15…", "name": "Arjun K.", "price": 60, "…": "…" }],
  "reviewedByMe": []
}
```

Errors: `400 INVALID_ID`, `401`, `403 FORBIDDEN`, `404 JOB_NOT_FOUND`.

### `POST /api/jobs/:id/start`

Poster only. `confirmed → in_progress` and sets `startedAt`. Every crew member gets a `job_started` notification.
`200` → the job. Errors: `400 INVALID_TRANSITION`, `401`, `403 FORBIDDEN`, `404 JOB_NOT_FOUND`.

### `POST /api/jobs/:id/complete`

Poster only. `in_progress → completed` and sets `completedAt`. Adds 1 to `jobsCompleted` for the poster and every crew member. The crew gets a `job_completed` notification that links to `/my-jobs/:id/review`.
`200` → the job. Errors: `400 INVALID_TRANSITION`, `401`, `403 FORBIDDEN`, `404 JOB_NOT_FOUND`.

## Offers: poster side (Anshul)

### `POST /api/offers/:id/accept`

Poster only, only while the offer is `pending` and the job is `open`. The helper gets an `offer_accepted` notification.

Auto-fill is atomic. The helper is added to `acceptedHelpers` only if the job is still open and has a free spot, checked in the same database update. Two accepts racing for the last spot cannot over-fill the job; the loser gets `409 JOB_FULL`. When the last spot fills:

- the job becomes `confirmed`
- every other pending offer becomes `declined`, and those helpers get an `offer_declined` notification
- the crew gets a `job_confirmed` notification

`200` → `{ "offer": { …offer, "status": "accepted" }, "job": { …job, "status": "confirmed" } }`.
Errors: `400 INVALID_ID`, `401`, `403 FORBIDDEN`, `404 OFFER_NOT_FOUND`, `409 OFFER_NOT_PENDING`, `409 JOB_NOT_OPEN`, `409 JOB_FULL`.

### `POST /api/offers/:id/decline`

Poster only, only while `pending`. The helper gets an `offer_declined` notification.
`200` → the offer with `status: "declined"`. Errors: `400 INVALID_ID`, `401`, `403 FORBIDDEN`, `404 OFFER_NOT_FOUND`, `409 OFFER_NOT_PENDING`.

## Reviews (Anshul)

### `POST /api/reviews`

Body: `{ "jobId": "6b1a…", "revieweeId": "6b15…", "rating": 5, "comment": "On time and careful." }`. `rating` is a whole number from 1 to 5. `comment` is optional, at most 1000 characters.

Allowed only on `completed` jobs, only between the poster and an accepted helper (helpers don't review each other), and once per job, reviewer and reviewee. `direction` is set by the server (`poster_to_helper` or `helper_to_poster`). The reviewee's `ratingAsHelper` or `ratingAsPoster` is recomputed from all their reviews, and they get a `review_received` notification.

`201` → the review `{ id, job, reviewer, reviewee, direction, rating, comment, createdAt, updatedAt }`.
Errors: `400 VALIDATION_ERROR`, `400 JOB_NOT_COMPLETED`, `400 SELF_REVIEW`, `401`, `403 NOT_PARTICIPANT`, `404 JOB_NOT_FOUND`, `409 ALREADY_REVIEWED`.

### `GET /api/reviews/user/:id`

Reviews the user received, newest first. Query: `page` (default 1), `pageSize` (default 20, max 50).

```json
{
  "items": [
    {
      "id": "6b1d…",
      "direction": "poster_to_helper",
      "rating": 5,
      "comment": "On time and careful.",
      "reviewer": { "id": "6b14…", "name": "Priya S.", "avatarUrl": "…" },
      "job": { "id": "6b1a…", "title": "Studio move-out", "type": "full_move" },
      "createdAt": "…"
    }
  ],
  "total": 1,
  "page": 1,
  "pageSize": 20
}
```

Errors: `400 VALIDATION_ERROR` (bad id), `401`.

## Notifications (Anshul)

Types: `offer_received`, `offer_accepted`, `offer_declined`, `job_confirmed`, `job_started`, `job_completed`, `job_cancelled`, `review_received`. `link` is a client route.

### `GET /api/notifications`

Your notifications, newest first. Query: `page` (default 1), `pageSize` (default 30, max 50). The NavBar polls this with `pageSize=1` every 30 s for the bell badge.

```json
{
  "items": [
    {
      "id": "6b1e…",
      "user": "6b14…",
      "type": "offer_received",
      "message": "Arjun K. applied at $60 for \"Studio move-out\".",
      "link": "/my-jobs/6b1a…",
      "read": false,
      "createdAt": "…"
    }
  ],
  "total": 12,
  "page": 1,
  "pageSize": 30,
  "unreadCount": 3
}
```

Errors: `401`.

### `POST /api/notifications/read-all`

Marks all your notifications read. `200` → `{ "unreadCount": 0 }`. Errors: `401`.

### `POST /api/notifications/:id/read`

Marks one of your notifications read (the list page calls this when you open one). `200` → the notification.
Errors: `400 INVALID_ID`, `401`, `404 NOTIFICATION_NOT_FOUND`.

---

## Move-out week (Krishna)

### `GET /api/move-out-week`

Upcoming `open` and `confirmed` jobs in a peak window, grouped by day (Champaign time), with the open spots on each day. Peak windows are the same ones the suggested price uses: **move-out** May 1–20 and **move-in** Aug 10–31. Jobs that have already started are left out.

Query: `window=move-out|move-in` (optional). Without it you get the window that's happening now, or else the one that starts next. A window that has already ended this year rolls over to next year.

`200`:

```json
{
  "window": {
    "kind": "move-out",
    "label": "Move-out week",
    "start": "2027-05-01T05:00:00.000Z",
    "end": "2027-05-21T05:00:00.000Z",
    "firstDay": "2027-05-01",
    "lastDay": "2027-05-20",
    "active": false
  },
  "days": [
    {
      "day": "2027-05-01",
      "openSpots": 1,
      "jobs": [
        {
          "id": "6b1a…",
          "title": "Move-out: studio to storage before my flight",
          "type": "full_move",
          "status": "open",
          "date": "2027-05-01T15:00:00.000Z",
          "estimatedHours": 3,
          "helpersNeeded": 2,
          "spotsFilled": 1,
          "openSpots": 1,
          "budgetPerHelper": 70,
          "payPerHour": 23.33,
          "vehicleNeeded": true,
          "pickup": {
            "address": "51 E John St, Champaign, IL 61820",
            "floor": 3,
            "access": "elevator"
          },
          "isOwn": false,
          "poster": {
            "id": "6b14…",
            "name": "Liam O'Connor",
            "avatarUrl": "",
            "ratingAsPoster": { "avg": 0, "count": 0 }
          }
        }
      ]
    }
  ],
  "totals": { "jobs": 6, "openSpots": 6, "fullJobs": 2 }
}
```

`openSpots` is `helpersNeeded − spotsFilled` for open jobs and `0` for confirmed ones. Only days that have jobs are listed. Your own jobs are included with `isOwn: true` (the page links them to `/my-jobs/:id`).

Errors: `400 VALIDATION_ERROR` (unknown `window`), `401`.
