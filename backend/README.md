# Smart Campus backend

## Setup

1. Use Python 3.13 and activate the existing backend virtual environment:
   `.\venv\Scripts\Activate.ps1`
2. Install the listed dependencies:
   `python -m pip install -r requirements.txt`
3. Keep the existing `backend\.env` file private. It must define `DB_USER`,
   `DB_PASSWORD`, `DB_NAME`, and a strong `JWT_SECRET_KEY`. Optionally define
   `DB_HOST`, `DB_PORT`, `FLASK_SECRET_KEY`, `FLASK_DEBUG`, `CORS_ORIGINS`,
   and `COE_FACULTY_IDS`. Student account activation remains disabled unless
   the institution configures `STUDENT_ACTIVATION_OTP_ENABLED=true`,
   `STUDENT_ACTIVATION_SMTP_HOST`, `STUDENT_ACTIVATION_SMTP_FROM`, and the
   SMTP port (default `587`). SMTP username/password are optional but must be
   supplied together. Delivery always uses STARTTLS. Keep all mail credentials
   private.
4. From this directory, initialize only tables missing from the connected
   database:
   `python -m flask --app app:app init-db`
5. Start the server:
   `python app.py`

The database bootstrap uses SQLAlchemy `create_all()` with its existence
checks. It creates missing modeled tables only; it does not drop, recreate, or
alter existing tables or rows. The pre-existing PostgreSQL tables are mapped
to their inspected column names and constraints. For future changes to an
existing table, write and review an explicit migration before applying it.

## Authentication

`POST /api/auth/login` accepts `login_id` or a faculty `staff_id` and
`password`. An optional `portal` checks the account's existing role; it cannot
grant a role. `POST /api/auth/register` is limited to parent accounts.
Students must use the master-record activation flow; faculty and COE accounts
must be provisioned by trusted staff. Parent-child links are provisioned in
the database by trusted staff; parent registration cannot link a child.

## Student account activation

The public student flow is `POST /api/auth/student-activation/verify`,
`POST /api/auth/student-activation/confirm`, then
`POST /api/auth/student-activation/activate`. Verification checks the official
register number and DOB stored in `student_profiles` and
`student_personal_info`. DOB and student details are not returned by the first
step. A one-time code is sent only to the college email on the preloaded
student's linked `users` row; DOB is never returned, and profile details are
returned only after that code is confirmed. Verification is rate-limited per
normalized register number and OTP guesses are bounded per challenge. A
deployment should also apply client-IP throttling at its trusted edge proxy.
The application allows five verification attempts per register number per
hour and five code guesses per challenge.
Failure responses do not distinguish unknown register numbers, incorrect DOB,
or ineligible/already activated accounts.

For local development only, `SMARTCAMPUS_ENV=development` selects a dedicated
SQLite database at `backend\instance\smart-campus-dev.sqlite3`; it does not
connect to the configured PostgreSQL database. The development registration
flow skips email only for the explicitly marked fictional seed records and
clearly reports that email verification is unavailable. It never allows
DOB-only activation for other profiles. Create the ten fictional records and
start the backend from PowerShell in this directory:

```powershell
$env:SMARTCAMPUS_ENV = "development"
python .\scripts\seed_dev_students.py
python .\app.py
```

The seed command is non-destructive and idempotent, refuses non-development
mode or non-SQLite databases, and prints the register numbers and fictional
DOBs. For example, `DEV-TEST-001` uses `2005-01-01`. Set a new password on
`/student/register`; the activated account then logs in with its register
number. No placeholder password is printed; the user creates the usable
password during activation. Do not copy these fixtures into an institution
database or production deployment.

The current schema requires every `student_profiles` row to reference a
`users` row. Therefore the trusted master-data import must preload the linked
user as `user_type="student"` and `is_active=false`, with the official name and
college email, plus its `student_profiles` record and `student_personal_info`
DOB. The activation endpoint updates only that linked user's register-number
login ID, password hash, and active flag; it does not accept or change academic
identity fields. The user's email must be institution-controlled because it
receives the additional verification code. Department and batch display use
the existing department and placement/batch relations; academic year is shown
only when the student's subject registrations provide one unambiguous value.

The OTP integration is fail-closed and disabled by default. Configure an
institution-approved SMTP relay and official email data before enabling it.
Do not expose OTPs in logs or use DOB as the only production verification
factor. The new challenge and rate-limit tables are created by the existing
non-destructive bootstrap command; run `python -m flask --app app:app init-db`
after reviewing the target database. No student records are fabricated or
inserted by this application setup.

The login and `/api/auth/me` responses return the account `role` and a
server-derived `faculty_role` (`FA`, `Batch Coordinator`, `HOD`, `COE`, or
`Other Faculty`). `COE` is returned only when the staff ID matches the trusted
`COE_FACULTY_IDS` mapping.

Pass the returned bearer token in `Authorization: Bearer <token>`. Logout
revokes the access token using the `token_blocklist` table. COE is determined
only from `COE_FACULTY_IDS`, never from registration or login input.

## API groups

- Authentication: `/api/auth`
- Student academic records: `/api/student`
- Parent and linked-student records: `/api/parent`
- Faculty teaching and review tools: `/api/faculty`
- Examination office tools: `/api/coe`

Protected responses use `{"status":"success","data":...}` or
`{"status":"error","message":...}`. Timestamps and dates use ISO 8601.

The student API includes `/api/student/examinations`, which returns schedules
only for subjects registered to the authenticated student, and
`/api/student/academic-requests` for submitting and tracking that student's
requests. New requests are saved as `PENDING` at the `FA` stage; the current
approval implementation advances an approved FA request directly to `COE`.
Approval history includes the recorded decision, reviewer, remarks, and
timestamp. Batch Coordinator and HOD routing is not configured in the current
backend and is not inferred by the student interface.

`/api/student/arrears` returns only the authenticated student's exam results
explicitly marked `FAIL`, `FAILED`, or `ARREAR`. `/api/student/faculty-directory`
returns faculty names, roles, departments, office locations, and availability
to authenticated students; it does not expose staff IDs or contact details.
Parent-linked-student schedule, arrear, and request-history routes apply the
same link check before returning records. Faculty assessment listing is scoped
to allocated subjects; faculty availability updates are limited to that
faculty account. COE subject, registered-exam-student, and approval audit-log
routes require the COE role.

Parent routes for these modules are
`/api/parent/child/<student_id>/{timetable,examinations,arrears,requests}`.
Faculty modules use the existing profile, subject, student, request, query,
attendance, and marks routes, with `GET /api/faculty/assessments` and
`POST /api/faculty/availability` added for mark entry and availability.
COE subject and exam roster lookup are exposed at `/api/coe/subjects` and
`/api/coe/examinations/<exam_id>/students`; approval history is available at
`/api/coe/audit-logs`.

Hall tickets, previous question-paper files, hardware-submission reviews,
student-accessible faculty availability, and GPA calculation policy are not
currently exposed by the backend. The frontend identifies these modules as
unavailable rather than presenting demonstration data.

## Tests

From this directory run:

`python -m unittest discover -s tests -v`

The tests build a disposable SQLite schema. They do not seed, migrate, or
modify the configured PostgreSQL database.
