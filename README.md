# SkillBridge SA

**Connecting talent with opportunity.**

SkillBridge SA is a South African skills-focused employment and work-readiness platform developed by **Team Hexcode**. It helps job seekers build professional profiles, discover opportunities and apply, while giving employers tools to post jobs, review applicants and make hiring decisions. Administrators can review job listings before they appear to seekers.

> **Release:** V11 local development release (November 2026). The latest V11 code is on the [`feature/skillbridge-local-release-v11`](https://github.com/mpinizonke-blip/SkillBridge/tree/feature/skillbridge-local-release-v11) branch. The existing [Render deployment](https://skillbridge-web-o9ma.onrender.com) may run an earlier version and is **not** confirmation that V11 is deployed publicly.

## Features

### Job seekers

- Create an account using email/password or connect Google Sign-In.
- Maintain a professional profile with skills, education, availability, location, work experience and optional LinkedIn profile.
- Upload a profile picture and supporting certificates.
- Browse opportunities, view explainable skills-based matches, apply and track application statuses.
- Save contact preferences; opportunity email opt-in is separate from transactional account emails.
- Optionally upload, retrieve and delete an encrypted identity document **for local development testing only**. It is not required to apply and is not shared with employers.

### Employers

- Register and maintain an employer account.
- Submit opportunities for administrator review, manage listings and close opportunities.
- Review applicant cards with skills matching information, applicant profiles and filtering.
- Shortlist, accept or decline applications.
- Use a responsive dashboard and streamlined job-posting form.

### Administrators

- Review and approve or reject submitted opportunities.
- See pending opportunities separately from previously reviewed listings.
- Review platform-wide application activity.

### Authentication, privacy and email

- Password hashing with bcrypt, JWT sessions and role-based access controls.
- Google Identity Services sign-in with server-side ID-token verification and explicit linking for existing accounts.
- Password reset with expiring, single-use links and rate limits.
- Branded Resend welcome emails for newly registered seekers and employers, with a **return-to-SkillBridge button**.
- Google account-link confirmation and application-status notifications when email delivery is configured.
- Local AES-256-GCM encryption for optional identity documents, restricted to the owning account.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 14, React, TypeScript |
| Backend | Node.js, Express |
| Database | PostgreSQL, Sequelize ORM |
| Authentication | JWT, bcrypt, Google Identity Services / Google Auth Library |
| Transactional email | Resend |
| Images and certificates | Cloudinary where configured; local-development fallback for profile pictures |
| Hosting | Render deployment exists; V11 deployment not yet verified |

## Architecture

```mermaid
flowchart TD
  User[Job seeker / Employer / Admin] --> Web[Next.js web client]
  Web --> API[Express API]
  API --> Auth[JWT and role checks]
  API --> Database[(PostgreSQL)]
  API --> Email[Resend transactional emails]
  API --> Media[Cloudinary where configured]
  API --> LocalID[Local encrypted identity document storage - development only]
  Google[Google Identity Services] --> Web
  API --> GoogleVerify[Google ID token verification]
```

## Run locally

**Requirements:** Node.js 20 or newer, npm, PostgreSQL, Git and two terminal windows. The commands below assume local frontend port **3002**, backend port **4001** and PostgreSQL port **5432**.

1. Clone the repository and select the V11 branch:

   ```bash
   git clone https://github.com/mpinizonke-blip/SkillBridge.git
   cd SkillBridge
   git switch feature/skillbridge-local-release-v11
   ```

2. Create a local PostgreSQL development database. Set up `apps/core-backend/.env` with your own credentials. **Never commit this file.** You can configure the database using `DATABASE_URL`, or the individual `DB_*` variables.

   ```dotenv
   NODE_ENV=development
   PORT=4001
   FRONTEND_URL=http://localhost:3002
   DB_NAME=skillbridge_dev
   DB_USER=postgres
   DB_PASSWORD=YOUR_LOCAL_DATABASE_PASSWORD
   DB_HOST=localhost
   DB_PORT=5432
   JWT_SECRET=GENERATE_A_LONG_RANDOM_SECRET
   GOOGLE_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com
   RESEND_API_KEY=YOUR_RESEND_API_KEY
   EMAIL_FROM="SkillBridge SA <onboarding@resend.dev>"
   IDENTITY_DOCUMENT_KEY=YOUR_BASE64_ENCODED_32_BYTE_KEY
   ```

   The `GOOGLE_CLIENT_ID` and Resend settings are optional if you are not testing those features. **Do not enable real identity-document uploads for public users using local storage.** Keep `IDENTITY_DOCUMENT_KEY` securely backed up; replacing it would make previously encrypted documents unreadable.

3. In `apps/web-client/.env.local`, configure the backend URL and, if using Google login, the **same** Google web client ID:

   ```dotenv
   NEXT_PUBLIC_API_URL=http://localhost:4001
   NEXT_PUBLIC_GOOGLE_CLIENT_ID=YOUR_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com
   ```

   For Google Sign-In in local development, configure `http://localhost:3002` as an **Authorized JavaScript origin** in your Google Cloud OAuth web client. If your app is in testing mode, add the intended Google account as a test user.

4. Install dependencies and start the backend:

   ```powershell
   cd apps/core-backend
   npm.cmd install
   npm.cmd start
   ```

5. In a second terminal, start the frontend:

   ```powershell
   cd apps/web-client
   npm.cmd install
   npm.cmd run dev -- -p 3002
   ```

6. Visit **http://localhost:3002**. Use `http://localhost:4001/health` to check the backend.

> **Windows note:** Use `npm.cmd` instead of `npm` if PowerShell blocks `npm.ps1` due to script-execution policy. Do not enable public demo accounts or publish development secrets.

## Email setup and limitations

SkillBridge sends transactional onboarding emails through Resend when `RESEND_API_KEY`, `EMAIL_FROM` and `FRONTEND_URL` are configured. Welcome messages contain a blue button linking to `FRONTEND_URL`.

- Resend's `onboarding@resend.dev` sender is intended for initial testing and is restricted to sending to authorized test recipients. It is **not** suitable for unrestricted production registration emails.
- To send to users generally, verify a domain you own in Resend, then set `EMAIL_FROM` to an authorized address at that domain.
- For production, `FRONTEND_URL` must use your public HTTPS website URL, **not** `http://localhost:3002`.
- Email delivery failures should not invalidate a successfully created account.

## Tests and build

```powershell
cd apps/core-backend
npm.cmd test

cd ../web-client
npm.cmd run build
```

**Last locally reported checks (V11):** 39 backend tests passed and the Next.js build successfully generated 8 static pages. Manual verification covered Google sign-in, a welcome email delivered to a test inbox, seeker applications and employer shortlisting, the dashboard layouts, and local identity-document upload/retrieval. These results do **not** replace production security or end-to-end testing.

## Suggested end-to-end walkthrough

1. Register or sign in as a seeker; complete the profile and add skills.
2. Review recommended opportunities and submit an application.
3. Sign in as an employer; review the applicant and change the application status.
4. Create a clearly marked test opportunity and submit it for administrator review.
5. Sign in as an administrator; approve or reject it and confirm the outcome.
6. Confirm only approved, open opportunities appear to seekers, and close the test listing afterward.

**Remaining manual check:** A newly posted employer opportunity passing through administrator approval and seeker visibility still needs final end-to-end confirmation for V11.

## Selected API routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/health` | Backend health check |
| POST | `/api/auth/register` | Register a new account |
| POST | `/api/auth/login` | Email/password login |
| POST | `/api/auth/google` | Google sign-in or registration flow |
| POST | `/api/account/google/link` | Explicit Google account linking |
| POST | `/api/auth/forgot-password` | Request password reset |
| POST | `/api/auth/reset-password` | Reset password with valid token |
| GET / PATCH | `/api/account/contact` | Read/update contact preferences |
| GET / PATCH | `/api/profile` | Read/update seeker profile |
| POST / GET / DELETE | `/api/profile/nationality-proof` | Owner-only local private document handling |
| GET / POST | `/api/jobs` | View and create opportunities |
| PATCH | `/api/jobs/:id/verify` | Administrator moderation |
| PATCH | `/api/jobs/:id/close` | Close an opportunity |
| POST | `/api/jobs/:id/apply` | Apply for an opportunity |
| GET / PATCH | `/api/applications` / `/api/applications/:id` | View applications / update application status |
| GET | `/api/matches` | Skills-based matches |

Protected routes require an `Authorization: Bearer <token>` header. Role permissions differ per route.

## Known limitations and production prerequisites

- This release is verified **locally**, not as a full production launch.
- Identity documents are encrypted but stored on a local filesystem. They must not be collected from real users on ephemeral or public deployments; first integrate durable private storage, access controls, retention rules and a secure recovery plan.
- Profile-picture and certificate storage must also be checked for persistence and appropriate access controls in production.
- Unrestricted Resend delivery requires a verified sending domain. Automatic opportunity alerts are not yet implemented.
- Review production settings for CORS, HTTPS, environment secrets, database backups, migrations and rate limits.
- Finish the employer-post → admin-approve → seeker-visible end-to-end check.
- Skills matching is explainable and rule-based, not a claimed AI model.
- Never publish demo passwords, customer data, private identity documents or test vacancies as genuine openings.

## Development team

**Team Hexcode**

- Zonke Mpini
- Yamkelani Gqokoma
- Siphamandla Klaas
- Thembalethu Sambo
- Inam Khwetana

## Repository

[GitHub: mpinizonke-blip/SkillBridge](https://github.com/mpinizonke-blip/SkillBridge)
