# MentorLagbe Server

REST API for MentorLagbe, built with Express.js and MongoDB. Authentication is handled by Better Auth in the client app; this server only verifies the JWT with `jose` and checks the user's role in MongoDB.

**Live API:** https://mentorlagbe-serverside.vercel.app
**Client repository:** https://github.com/Raiyan-Jisan/mentorlagbe-client
**Server repository:** https://github.com/Raiyan-Jisan/mentorlagbe-server

## Key features

- JWT verification with `jose` and the Better Auth JWKS endpoint (issuer, audience and algorithm enforced)
- Role middleware: `verifyStudent`, `verifyTutor`, `verifyAdmin` (role always read from MongoDB)
- Four collections: users, tuitions, applications, payments
- Server-side search, filters, sorting and pagination
- Free tutor limit of 2 tuition posts enforced on the server
- Stripe Checkout and server-side payment verification, idempotent through a unique index
- ImgBB upload endpoint with file type, signature and size validation
- Admin APIs for statistics, users, tuition approval and read-only transactions

## API routes

| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/api/tuitions` | Public | Approved tuitions (`search`, `subject`, `classLevel`, `mode`, `sort`, `page`, `limit`) |
| GET | `/api/tuitions/filters` | Public | Filter options |
| GET | `/api/tuitions/:id` | Public | Tuition details |
| GET | `/api/stats` | Public | Home page statistics |
| GET/POST | `/api/tuitions/mine`, `/api/tuitions` | Tutor | My tuitions, create (free limit 2) |
| PATCH/DELETE | `/api/tuitions/:id`, `/api/tuitions/:id/toggle` | Tutor, owner | Update, delete, open/close |
| POST | `/api/applications` | Student | Apply (no duplicates) |
| GET/DELETE | `/api/applications/mine`, `/api/applications/:id` | Student | My applications, cancel while pending |
| GET/PATCH | `/api/applications/tutor`, `/api/applications/:id/status` | Tutor | Applicants, accept or reject while pending |
| GET | `/api/dashboard/student`, `/api/dashboard/tutor` | Student, Tutor | Dashboard statistics |
| GET/PATCH | `/api/users/me` | Signed in | Profile |
| POST | `/api/uploads/image` | Signed in | ImgBB upload (multipart field `image`) |
| POST | `/api/payments/create-checkout-session` | Student, Tutor | Start Stripe Checkout |
| POST | `/api/payments/verify` | Student, Tutor | Verify payment and activate Pro |
| GET | `/api/admin/stats`, `/api/admin/users`, `/api/admin/tuitions`, `/api/admin/transactions` | Admin | Admin data |
| PATCH | `/api/admin/users/:id/role`, `/api/admin/tuitions/:id/approval` | Admin | Change role, approve or reject |

## Tech stack and npm packages

express, cors, dotenv, jose, mongodb, multer, stripe, nodemon.

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values
3. `npm run dev` (runs on port 8000)
4. Optional: `node seed.js` adds demo tutors, students and 12 approved tuitions

## Environment variables

`PORT`, `NODE_ENV`, `MONGODB_URI`, `MONGODB_DATABASE`, `CLIENT_URL`, `JWT_ISSUER`, `JWT_AUDIENCE`, `IMGBB_API_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_PRICE_TUTOR`, `STRIPE_PRICE_STUDENT`