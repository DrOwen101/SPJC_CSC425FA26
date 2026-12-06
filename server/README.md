# SPJC API

## Local login

The dashboard API requires a local account. Passwords are stored as scrypt hashes; successful logins use an HTTP-only session cookie, and the server loads roles from `student_dashboard.user_roles` on every request.

1. Apply `database/013_local_auth.sql` to the configured PostgreSQL database.
2. In your private `server/.env`, set `INITIAL_ADMIN_EMAIL` and `INITIAL_ADMIN_PASSWORD` (at least 12 characters). Do not commit this file or share the password.
3. From the repository root, run `npm run provision:admin --prefix server` once to create or reset that administrator.
4. Start the app with `npm run dev` from the repository root and sign in with that email and password.

The setup command prints no password. Subsequent users and role assignments must be provisioned by an administrator or directly by a trusted database administrator. Admin-only CRUD routes return HTTP 403 to non-admin users. Assignment writes are available to faculty and admins.

The session cookie is HTTP-only, SameSite=Lax, and Secure in production. Keep `.env` private and use HTTPS when deployed.

## Run the server

From the repository root, install the server dependencies and start both apps with the existing root development command:

```powershell
npm install --prefix .\server
npm run dev
```

The API listens on `http://localhost:3000`. PostgreSQL must be running and configured in `server/.env`. The login endpoints and `/api/health` are public; protected data endpoints require the session cookie returned by login.

## API access

Sign in through the frontend. The browser stores an HTTP-only session cookie and automatically sends it with API requests. Do not remove the authentication middleware or treat a client-supplied role as proof of authorization. Admin-only catalog, faculty, student-management, and course-section writes are checked against `student_dashboard.user_roles` on the server. Assignment writes are restricted to faculty and admins.

`/api/health` is public for monitoring. `/api/auth/login`, `/api/auth/me`, and `/api/auth/logout` manage local sessions. All other API endpoints require authentication.

## Transcript data

The editable JSON object is in [`src/data/transcripts.json`](src/data/transcripts.json). Its `students` array contains exactly five transcripts, each with:

- `studentID`, `firstName`, `lastName`, `major`, `institution`, and `isMockData`.
- `semesters`: two completed terms, each containing four courses, `creditsAttempted`, `creditsEarned`, and `gpa`.
- Each course contains `courseCode`, `courseTitle`, `creditHours`, and `grade`.
- `summary`: overall `creditsAttempted`, `creditsEarned`, and `cumulativeGPA`.

Grades were randomly selected once and saved, so repeated requests and server restarts return the same data. Restart the server after editing the JSON (or use the development watcher). If grades or credits change, update the stored summaries and run the tests to verify them.

GPA uses A=4, B=3, C=2, D=1, F=0, weighted by credit hours and rounded to two decimal places. F grades count toward attempted credits and GPA but earn no credits. Cumulative GPA is calculated from all courses, not rounded semester averages. A frontend can use `.toFixed(2)` for display.

## Frontend request example

```javascript
const API_BASE_URL = 'http://localhost:3000'; // Replace with the instructor's address.

async function loadTranscript(studentID) {
  const response = await fetch(
    `${API_BASE_URL}/api/transcripts/${encodeURIComponent(studentID)}`
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || 'Unable to load transcript.');
  }

  return data;
}

// Call this from a form submit handler; use the result to render your own UI.
try {
  const transcript = await loadTranscript('1001');
  console.log(transcript.firstName, transcript.lastName);
  console.log(transcript.semesters);
  console.log(transcript.summary.cumulativeGPA.toFixed(2));
} catch (error) {
  console.error(error); // Show a friendly message in your frontend.
}
```

Suggested practice: build a student ID form, a loading indicator, an error message, a table for each semester, and a cumulative GPA/credits summary. Use `/api/students` if you want a dropdown of available students.

## Included React example

The Lab 7 Student Dashboard imports and renders `<StudentLookup />` in [`Dashboardstudent.tsx`](../client/src/Dashboardstudent.tsx). [`StudentLookup.tsx`](../client/src/StudentLookup.tsx) owns the form, state, API request, and result rendering. It requests `/api/students` only after a full-name search and displays one matching student's ID, first name, last name, and major. Blank, missing, ambiguous, and failed searches display messages instead of records. [`studentLookupApi.ts`](../client/src/studentLookupApi.ts) supplies response types, validation, and name normalization; `StudentLookup.css` supplies the lookup styles.

The dashboard also renders the Lab 6 [`TranscriptCard.tsx`](../client/src/TranscriptCard.tsx) for student ID searches and full transcripts. It operates independently of the Lab 7 name lookup:

```tsx
import TranscriptCard from './TranscriptCard'

// Use inside a component's JSX:
<TranscriptCard id="transcript" />
```

It loads student `1001` initially. Enter another ID and select **Load transcript** to request a different record. The example uses Axios with `async`/`await`, checks HTTP errors and JSON fields, and cancels requests on navigation or after a 15-second timeout.

Run `npm run dev` from the repository root to start both applications. Open the frontend's Student tab. By default, the card calls port `3000` on the same hostname and protocol as the frontend. To connect to another API host, pass its base URL (without `/api`):

```tsx
<TranscriptCard apiBaseUrl="https://your-api.example.com" />
```

Alternatively, set `VITE_API_BASE_URL=https://your-api.example.com` in `client/.env.local` and restart Vite (or rebuild for production). The value is a public server address, not a secret. For an HTTPS frontend, use an HTTPS API. The optional `id` prop supports page anchors when mounting this standalone example.

## Let classmates connect

**Same classroom network:** deploy the frontend and API on a trusted HTTPS host, configure PostgreSQL and `CLIENT_ORIGIN`, and provision an account for each user. Share the frontend address, not a direct API data URL. On their computers, `localhost` means their own computer. Campus Wi-Fi must permit connections between devices; being on the same Wi-Fi alone does not guarantee access.

**Public internet:** run the `server` folder on a Node.js host with install command `npm ci --omit=dev` and start command `npm start`. Configure PostgreSQL, `DB_*`, `CLIENT_ORIGIN`, and a secure `.env`; configure the host's health check to `/api/health`. The server accepts the host's `PORT` environment variable. Use HTTPS for both frontend and API so the session cookie is Secure. Provision admin and user accounts out of band; never publish credentials.

Running locally does not create a public internet URL. Verify the chosen address from a student's device before distributing it to the class.

## Verify

```bash
npm test --prefix server
```

Tests make real HTTP requests on a temporary local port and cover all five transcripts, GPA and credit totals, both lookup forms, invalid/unknown IDs, cross-origin requests, and database-independent status.
