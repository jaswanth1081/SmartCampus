This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Smart Campus authentication

The login pages use the existing Flask endpoint `POST /api/auth/login`. Set
`NEXT_PUBLIC_API_URL` in `frontend/.env.local` to the backend origin (for local
development, `http://127.0.0.1:5000`), then restart the Next.js server.

The browser sends credentials to the same-origin Next.js authentication route;
the server forwards only the backend's supported `login_id` or `staff_id`,
`password`, and `portal` fields. The returned JWT is stored in an HttpOnly,
SameSite cookie and is not exposed to browser JavaScript or local storage.
Dashboards verify the session with the backend before showing portal content.
Parent accounts sign in with their account ID, not an email address.

The upstream login payload is:

```json
{ "login_id": "...", "password": "...", "portal": "student" }
```

Parents use `portal: "parent"` and their account `login_id`; faculty send
`staff_id` with `portal: "faculty"`. Flask's success response has this shape:

```json
{
  "status": "success",
  "data": {
    "access_token": "...",
    "token_type": "Bearer",
    "role": "faculty",
    "faculty_role": "Other Faculty",
    "redirect": "/faculty/dashboard",
    "user": {}
  }
}
```

The Next.js route removes `access_token` from the browser response. The
authenticated session is checked against `GET /api/auth/me`.

## Student dashboard

The student dashboard provides separate pages for academic records, requests,
helpdesk queries, notifications, and reports. Academic data is loaded through
same-origin Next.js routes, which forward the HttpOnly JWT to role-protected
Flask student endpoints. Attendance, marks, schedules, results, arrears,
faculty directory data, and request history are based on backend records; the
dashboard does not seed demonstration student data.

The current backend routes academic requests from FA directly to COE. It does
not configure Batch Coordinator or HOD stages. Hall tickets, previous
question-paper files, hardware-submission reviews, and GPA conversion policy
are not yet available through the backend; the dashboard labels those modules
as unavailable instead of inventing records or academic policy.

## Student account activation

The Student Login page links to `/student/register`. Activation verifies the
official register number and date of birth against backend master records,
then reveals the record only after the backend's configured verification
method succeeds. In production, that method is an OTP sent to the linked
college email; students can set only their password, and academic identity
remains sourced from the backend. For local development, email verification
is explicitly unavailable and DOB-only continuation is limited to the ten
fictional records in the backend development SQLite database. Do not populate
production with fabricated student records.

## Parent, faculty, and COE dashboards

The parent dashboard scopes records to the parent's linked student. Faculty
tools use allocated subjects for attendance and marks entry, and provide
request/helpdesk review and availability management. COE tools cover exam
scheduling, exam attendance, results, approvals, and audit history. These
portals use the same authenticated proxy and role checks as the student
dashboard.

The backend has no configurable Batch Coordinator/HOD approval route,
question-paper repository, hardware-submission workflow, or GPA conversion
policy. Faculty announcement publishing and a faculty notification inbox are
also not implemented in the existing API. Those features are identified as
unavailable; dashboard pages do not substitute fabricated academic records.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
