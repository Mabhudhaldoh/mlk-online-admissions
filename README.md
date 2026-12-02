# MLK Online Admissions System — 2027

A full-stack admissions portal for Martin Luther King Jnr Family of Schools.

## Features

- Public applications for Infants, Junior and High School.
- 2027 class choices: ECD A/B, Grades 1–7, Forms 1–4, Lower Six and Upper Six.
- Required birth certificate, latest school report and passport-size photograph uploads. Transfer letter is optional.
- PDF application generation with a unique reference.
- Email notification to the school's admissions inbox and acknowledgement to the parent/guardian.
- Application tracking using reference number + parent email.
- Secure administrator login with hashed passwords and JWT sessions.
- Admin dashboard, filters, document downloads, PDF downloads, status updates and CSV export.
- Parent email notification when application status changes.
- File type and size validation, rate limiting, Helmet security headers and MongoDB-backed storage.

## Requirements

- Node.js 20+
- MongoDB Atlas database
- SMTP account / email provider

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and configure:
   - `MONGODB_URI`
   - `JWT_SECRET` (use a long random secret)
   - `SCHOOL_ADMISSIONS_EMAIL`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - `CLIENT_ORIGIN=http://localhost:5173`

3. Create the first administrator:

   ```bash
   npm run seed-admin
   ```

4. Start the frontend and API:

   ```bash
   npm run dev
   ```

5. Open `http://localhost:5173`.

## Vercel deployment

1. Push this project to a new GitHub repository.
2. Import the repository into Vercel. Keep the project root at the repository root.
3. Add all required environment variables from `.env.example` in Vercel Project Settings → Environment Variables.
4. Set `CLIENT_ORIGIN` to the deployed website origin.
5. Deploy. The `vercel.json` file builds the React frontend and routes `/api/*` to the Express serverless function.
6. Run `npm run seed-admin` locally against the production MongoDB URI once to create the first administrator. Do not expose the admin password in frontend code or commit `.env`.

## Important configuration before accepting real applications

- Replace the example admissions and administrator email addresses with the school's actual monitored email addresses.
- Configure and test SMTP delivery. Email delivery is recorded separately for the school and parent. If an email provider is temporarily unavailable, the application is still saved and the response warns that one or more notifications failed; staff should check the email log and contact the applicant if needed. Configure provider credentials and verify sender-domain authentication (SPF/DKIM) before launch.
- Use a strong unique `JWT_SECRET` and a strong administrator password.
- Confirm the school-approved class list and supporting-document policy before launch.
- Review privacy/retention requirements for learner identity documents. Restrict database access, enable backups, and define who may download documents.
- The application stores uploaded documents in MongoDB as binary data. Monitor database storage and set an appropriate retention policy.
- Add a production email provider and consider object storage for larger-scale file volumes.

## API overview

- `GET /api/health`
- `POST /api/applications` — multipart form submission
- `GET /api/applications/track/:reference?email=...`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/applications` — admin only
- `GET /api/applications/stats` — admin only
- `GET /api/applications/:id` — admin only
- `GET /api/applications/:id/pdf` — admin only
- `GET /api/applications/:id/documents/:document` — admin only
- `PATCH /api/applications/:id/status` — admin only
- `GET /api/applications/export/list.csv` — admin only

## Notes

The system is delivered as source code, not a live deployment. It needs the school's MongoDB Atlas URI, SMTP credentials and real admissions email address configured before it can send messages or accept production applications. The school should review the privacy notice and consent wording before going live.
