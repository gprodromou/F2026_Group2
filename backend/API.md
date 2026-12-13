# API documentation: Fit4You backend

This file lists every route of the backend: its address, who may use it, what to send, what comes back, and which errors it gives. It is written so that a new developer can use the backend without reading the code (NFR12).

The examples were made with the demo data (`npm run seed`). The code of each route is in `src/routes/`, and the SQL is in `src/db/`.

## 1. The basics

| Topic | Rule |
|---|---|
| Address | `http://localhost:3000` (the port is `PORT` in `.env`) |
| Format | Everything is JSON. Send `Content-Type: application/json` with a body. |
| Login | Log in with `POST /auth/login`. The answer has a `token`. Send it in every other request: `Authorization: Bearer <token>`. The token is valid for 1 day. |
| Errors | An error is always `{ "error": "a short message" }` with the status code of the problem. The message is meant to be shown to the user. |
| Dates | Text like `2026-11-30` (year-month-day). `from` and `to` periods include both days. |
| Roles | `user` (a normal account) and `admin` (an administrator). The role is inside the token. |

### Status codes used

| Code | Meaning in this API |
|---|---|
| 200 | Done (read, update, delete). |
| 201 | Created (a new account, workout, goal, report, template). |
| 400 | The data sent is wrong or missing. Nothing was saved. The message says what is wrong. |
| 401 | No token, a wrong or expired token, a wrong password, or the account is no longer active. |
| 403 | The token is fine, but the role is not allowed on this route (for example an admin on a user route). Also a login to a deactivated account. |
| 404 | The thing does not exist, **or it belongs to another user**. The two cases look the same on purpose (NFR03). |
| 409 | A conflict: the email is already registered, or 2FA is already on. |
| 500 | Something broke in the server: `{ "error": "Something went wrong" }`. |

### Who may use which route

- **Public:** `GET /health`, `POST /auth/register`, `POST /auth/login`.
- **Any logged-in token:** `GET /me`.
- **User only** (a normal account that is active): `/workouts`, `/goals`, `/stats`, `/reports`, `/profile`, `/me/password`, `/share`, `/auth/2fa`. An admin token gets 403. A deactivated or deleted account gets 401 `This account is no longer active`, even with an old token.
- **Admin only:** everything under `/admin`. A user token gets 403.

Every user route works only on the data of the person in the token (NFR03). There is no user id in the addresses of user routes.

## 2. All routes at a glance

| Method and address | Who | What it does | Requirement |
|---|---|---|---|
| `GET /health` | public | Is the server and the database working | - |
| `POST /auth/register` | public | Create an account | RQ01, RQ02 |
| `POST /auth/login` | public | Log in (users and admins), with the 2FA code if 2FA is on | RQ03, UC14 |
| `GET /me` | any token | Who is logged in | - |
| `POST /auth/2fa/setup` | user | Make the secret key for 2FA | UC14 |
| `POST /auth/2fa/enable` | user | Turn 2FA on with a code | UC14 |
| `POST /workouts` | user | Add a workout | RQ06 |
| `GET /workouts` | user | List my workouts, filter by date | RQ07 |
| `GET /workouts/:id` | user | One workout | RQ07 |
| `PUT /workouts/:id` | user | Change a workout | RQ08 |
| `DELETE /workouts/:id` | user | Delete a workout | RQ09 |
| `POST /goals` | user | Create a goal | RQ10 |
| `GET /goals` | user | List my goals with their status | RQ11 |
| `GET /goals/:id` | user | One goal | RQ11 |
| `GET /goals/:id/progress` | user | Progress of a goal | RQ13 |
| `PUT /goals/:id` | user | Change a goal | RQ12 |
| `DELETE /goals/:id` | user | Delete a goal | RQ12 |
| `GET /share/goals/:id` | user | A shareable text for a completed goal | UC09 |
| `GET /stats` | user | Totals and chart data for a period | RQ14 |
| `GET /stats/trend` | user | Last 4 weeks or 6 months | RQ15 |
| `POST /reports` | user | Make and save a progress report | RQ14, RQ16 |
| `GET /reports` | user | List my saved reports | RQ14 |
| `GET /profile` | user | My profile | RQ05 |
| `PUT /profile` | user | Change my profile | RQ05 |
| `PUT /me/password` | user | Change my password | UC04 |
| `GET /admin/users` | admin | List the accounts | RQ17 |
| `GET /admin/users/:id` | admin | One account | RQ17 |
| `PATCH /admin/users/:id` | admin | Deactivate or reactivate an account | RQ18 |
| `DELETE /admin/users/:id` | admin | Delete an account and its data | RQ18 |
| `GET /admin/reports/:userId` | admin | Performance report of one user | RQ21 |
| `POST /admin/exercise-plans` and `GET`, `GET /:id`, `PUT /:id`, `DELETE /:id` | admin | Exercise plan templates | RQ19 |
| `POST /admin/goal-templates` and `GET`, `GET /:id`, `PUT /:id`, `DELETE /:id` | admin | Goal templates | RQ20 |

## 3. Accounts and login

### `GET /health`
Answer 200: `{ "status": "ok", "database": "connected" }`.

### `POST /auth/register`
Creates a normal user account (RQ01). The email is saved in small letters, so `Anna@Mail.com` and `anna@mail.com` are the same account.

Send:
```json
{ "name": "Anna", "email": "anna@example.com", "password": "secret123",
  "dateOfBirth": "2000-05-14", "height": 170, "weight": 65 }
```
`name`, `email` and `password` are required. The password needs at least 8 characters. `dateOfBirth`, `height` (cm) and `weight` (kg) are optional.

Answer 201: `{ "userId": 2 }`

Errors: 400 for a missing name, email or password; an email that does not look like `a@b.c`; a password shorter than 8 characters; a birth date that is not like `2000-05-14` or is in the future; a height outside 50 to 300 or a weight outside 20 to 500. 409 `This email is already registered`.

### `POST /auth/login`
Logs in a user **or an administrator** (admins are in their own table and use the same route). The answer for an admin has the role `admin` inside the token.

Send: `{ "email": "demo@example.com", "password": "demo1234" }`

Answer 200: `{ "token": "eyJhbGciOi..." }`

If the user has 2FA on, send the 6-digit code too: `{ "email": "...", "password": "...", "code": "123456" }`. A code from the 30-second step before or after the current one is also accepted.

Errors:
- 401 `Wrong email or password` (also when the email or password is missing).
- 401 `2FA code required`: the email and password are right, but the user has 2FA on and sent no code. The website then shows the code screen and sends the login again with the code.
- 401 `Wrong 2FA code`.
- 403 `This account is deactivated`.

### `GET /me`
Needs any token. Answer 200: `{ "user": { "user_id": 1, "role": "user" } }`

## 4. Two-factor login (2FA)

Both routes are for a logged-in **user**.

### `POST /auth/2fa/setup`
Makes a new secret key and saves it. 2FA is still off. Show the QR code of `otpauthUrl` (or the `secret` as text) so the user can add it to an authenticator app.

Answer 200:
```json
{ "secret": "BQKTU7YWPJ7BGWJZ",
  "otpauthUrl": "otpauth://totp/Fit4You:demo%40example.com?secret=BQKTU7YWPJ7BGWJZ&issuer=Fit4You" }
```
Error: 409 `2FA is already on`. A second setup would replace the key and lock the user out of the phone app, so it is refused.

### `POST /auth/2fa/enable`
Send the current code from the app: `{ "code": "123456" }`. Answer 200: `{ "message": "2FA is now on" }`. From now on every login needs a code.

Errors: 400 `Set up 2FA first`, 400 `Wrong 2FA code`.

## 5. Workouts (RQ06 to RQ09)

A workout in the answers has these fields:
```json
{ "workout_id": 10, "user_id": 1, "workout_date": "2026-12-12", "exercise_type": "Yoga",
  "duration": 30, "calories_burned": 120, "equipment_used": "Mat" }
```

### `POST /workouts`
Send:
```json
{ "workoutDate": "2026-12-10", "exerciseType": "Running", "duration": 30,
  "caloriesBurned": 300, "equipmentUsed": "Shoes" }
```
`workoutDate`, `exerciseType` and `duration` are required. `caloriesBurned` and `equipmentUsed` are optional (0 calories is a real value).

Answer 201: the new id and the goals this workout counts towards (an empty list if no current goal covers this date):
```json
{ "workoutId": 11,
  "goals": [ { "goalId": 1, "goalType": "calories", "current": 3330, "target": 5000, "percent": 67, "status": "active" } ] }
```
Errors 400 (the same rules for `PUT`): a missing date, type or duration; an exercise type of only spaces; a duration that is not more than 0 or is more than 1440 minutes (one day); negative calories; a date that is not a real date like `2026-11-30`; a date in the future.

### `GET /workouts`
Lists my workouts, newest first. Optional filter: `?from=2026-11-01&to=2026-11-30` (either one or both). Answer 200: an array of workouts. Error 400 for a date that is not real or a `from` after `to`.

### `GET /workouts/:id`
Answer 200: one workout. 404 `Workout not found` (also for another user's workout).

### `PUT /workouts/:id`
Send the same body as `POST`. Answer 200: `{ "updated": true }`. Errors: 400 (as above), 404.

### `DELETE /workouts/:id`
Answer 200: `{ "deleted": true }`. 404 if it does not exist or is not mine.

## 6. Goals (RQ10 to RQ13)

A goal has `goal_type` (`calories`, `duration` or `workouts`), `target_value`, `target_date`, `start_date` and a `status`:
- `active`: the target is not reached and the date is not over.
- `completed`: the target is reached.
- `expired`: the date passed and the target was not reached.

The status is worked out from the workouts between `start_date` and `target_date` every time it is asked for.

### `POST /goals`
Send: `{ "goalType": "calories", "targetValue": 5000, "targetDate": "2027-01-12" }`

Answer 201: `{ "goalId": 4 }`

Errors 400 (the same for `PUT`): a goal type that is not calories, duration or workouts; a target that is not more than 0; no date; a date in the past.

### `GET /goals`
Answer 200: my goals ordered by date, each with today's status:
```json
[ { "goal_id": 1, "user_id": 1, "goal_type": "calories", "target_value": 5000,
    "target_date": "2027-01-12", "status": "active", "start_date": "2026-11-22" } ]
```

### `GET /goals/:id`
Answer 200: one goal as above. 404 `Goal not found`.

### `GET /goals/:id/progress`
Answer 200: `{ "goalId": 1, "goalType": "calories", "current": 3330, "target": 5000, "percent": 67, "status": "active" }`. `percent` is at most 100. 404 `Goal not found`.

### `PUT /goals/:id`
Send the same body as `POST`. Answer 200: `{ "updated": true }`. Errors: 400, 404.

### `DELETE /goals/:id`
Answer 200: `{ "deleted": true }`. 404 `Goal not found`.

### `GET /share/goals/:id`
A text the user can copy to share a goal that is **completed** (UC09).

Answer 200:
```json
{ "goalId": 2, "goalType": "workouts", "target": 5, "current": 8, "targetDate": "2026-12-20",
  "summary": "I reached my fit4you goal: complete 5 workouts by 2026-12-20 (done: 8 workouts)!" }
```
Errors: 404 `Goal not found`; 400 `Only a completed goal can be shared`.

## 7. Statistics and reports (RQ14 to RQ16)

### `GET /stats`
Totals and chart data for a period. Optional `?from=2026-11-01&to=2026-11-30`. Without dates it covers everything.

Answer 200:
```json
{ "totals": { "workouts": 11, "duration": 440, "calories": 3330 },
  "caloriesByDay": [ { "date": "2026-11-23", "calories": 300 } ],
  "workoutsByType": [ { "exerciseType": "Running", "workouts": 4 } ] }
```
`duration` is in minutes. A period with no workouts gives zeros and empty lists, not an error. Error 400 for a date that is not real or a `from` after `to`.

### `GET /stats/trend?period=week` or `?period=month`
One row per week (the last 4 weeks) or per month (the last 6 months), oldest first. `period` is `week` if left out.
```json
[ { "from": "2026-11-23", "to": "2026-11-29", "workouts": 3, "duration": 135, "calories": 1050 } ]
```
Error: 400 for any other `period`.

### `POST /reports`
Makes the report of a period, **saves it**, and gives it back.

Send: `{ "from": "2026-11-01", "to": "2026-12-10" }` (both required).

Answer 201:
```json
{ "from": "2026-11-01", "to": "2026-12-10", "workouts": 9, "duration": 385, "calories": 2950,
  "summary": "9 workouts, 385 minutes, 2950 calories",
  "recommendation": "Low activity: about 1.6 workouts a week. Try for at least 3 workouts a week.",
  "reportId": 1 }
```
The recommendation depends on the workouts per week in the period:

| Workouts a week | Tip starts with |
|---|---|
| none | `No workouts in this period.` |
| fewer than 2 | `Low activity` |
| 2 to under 4 | `Good` |
| 4 or more | `Very active` |

A period shorter than a week counts as one week. Errors 400: a missing date, a date that is not real, a `from` after `to`.

### `GET /reports`
Answer 200: my saved reports:
```json
[ { "report_id": 1, "user_id": 1, "start_date": "2026-11-01", "end_date": "2026-12-10",
    "total_workouts": 9, "total_duration": 385, "total_calories": 2950,
    "summary": "9 workouts, 385 minutes, 2950 calories",
    "recommendation": "Low activity: about 1.6 workouts a week. Try for at least 3 workouts a week." } ]
```

## 8. Profile and password (RQ05, UC04)

### `GET /profile`
Answer 200: `{ "userId": 1, "name": "Demo User", "email": "demo@example.com", "dateOfBirth": "2000-05-14", "height": 178, "weight": 76.5 }`. The password is never sent.

### `PUT /profile`
Send only the fields to change: `name`, `dateOfBirth`, `height`, `weight`. For example `{ "weight": 75.5 }` changes only the weight. Answer 200: the new profile, as in `GET /profile`.

Errors 400: nothing to change was sent; an empty name; a birth date that is not like `2000-05-14` or is in the future; a height outside 50 to 300 cm; a weight outside 20 to 500 kg; an `email` (`The email cannot be changed here`).

### `PUT /me/password`
Send: `{ "currentPassword": "demo1234", "newPassword": "newSecret456" }`. Answer 200: `{ "updated": true }`.

Errors 400: a password missing; `Current password is wrong` (it is 400, not 401, so the website does not log the user out); a new password shorter than 8 characters.

## 9. Admin routes

All of these need an **admin** token. A user token gets 403.

### Accounts (RQ17, RQ18)

- `GET /admin/users`: `{ "users": [ { "user_id": 1, "name": "Demo User", "email": "demo@example.com", "role": "user", "account_status": "active" } ] }`. No password hashes.
- `GET /admin/users/:id`: `{ "user": { ... } }` as above. 404 `User not found`.
- `PATCH /admin/users/:id`: send `{ "accountStatus": "deactivated" }` or `{ "accountStatus": "active" }`. Answer 200: `{ "updated": true }`. A deactivated user cannot log in, and an old token stops working. Errors: 400 for any other status, 404.
- `DELETE /admin/users/:id`: deletes the account **and its workouts, goals and reports**. Answer 200: `{ "deleted": true }`. 404 `User not found`.

### Performance report of a user (RQ21)
`GET /admin/reports/:userId?from=2026-11-01&to=2026-12-10` (both dates required). The report is shown, not saved.

Answer 200:
```json
{ "user": { "userId": 1, "name": "Demo User", "email": "demo@example.com" },
  "from": "2026-11-01", "to": "2026-12-10",
  "totals": { "workouts": 9, "duration": 385, "calories": 2950 },
  "workoutsByType": [ { "exerciseType": "Running", "workouts": 3 } ],
  "recommendation": "Low activity: about 1.6 workouts a week. Try for at least 3 workouts a week." }
```
Errors: 400 for missing or wrong dates, 404 `User not found`.

### Exercise plan templates (RQ19) and goal templates (RQ20)
The two groups work in the same way.

| Method and address | Send | Answer |
|---|---|---|
| `POST /admin/exercise-plans` | `{ "templateName": "Beginner full body", "category": "Strength", "description": "..." }` | 201 `{ "exerciseTemplateId": 2 }` |
| `GET /admin/exercise-plans` | - | 200 an array |
| `GET /admin/exercise-plans/:id` | - | 200 one template |
| `PUT /admin/exercise-plans/:id` | same as `POST` | 200 `{ "updated": true }` |
| `DELETE /admin/exercise-plans/:id` | - | 200 `{ "deleted": true }` |
| `POST /admin/goal-templates` | `{ "templateName": "Burn 5000 calories in a month", "goalType": "calories", "description": "..." }` | 201 `{ "goalTemplateId": 2 }` |
| `GET /admin/goal-templates` | - | 200 an array |
| `GET /admin/goal-templates/:id` | - | 200 one template |
| `PUT /admin/goal-templates/:id` | same as `POST` | 200 `{ "updated": true }` |
| `DELETE /admin/goal-templates/:id` | - | 200 `{ "deleted": true }` |

A template row looks like `{ "exercise_template_id": 1, "admin_id": 1, "template_name": "Beginner full body", "category": "Strength", "description": "Three sessions a week, 30 minutes each." }`. A goal template has `goal_template_id` and `goal_type` instead of `exercise_template_id` and `category`.

Errors: 400 `Template name is required` (exercise plans) or `Template name and goal type are required` (goal templates); 404 `Template not found`.

## 10. Good to know

- Demo logins (after `npm run seed`): `demo@example.com` / `demo1234` (user) and `admin@example.com` / `admin1234` (admin).
- Without a token every route except the three public ones gives 401.
- Broken JSON in a body gives 400 `The data sent is not valid JSON`. An address that does not exist gives 404.
- The tests of every route are in `tests/`. Run them with `npm test`. `npx jest --coverage` shows which lines the tests reach.
