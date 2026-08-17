# Authentication and user ownership

## JWT strategy

MyGymBro uses JWTs stored in an HTTP-only cookie named `mygymbro_token`.

- The backend signs a token with the authenticated user ID.
- The cookie is sent with credentials enabled and is not accessible to client-side JavaScript.
- JWT verification checks both signature and expiration before allowing access to protected routes.
- If the token is missing, expired, or invalid, the API returns HTTP 401.
- `JWT_SECRET` must be set in the environment and must never be committed to source control.
- `JWT_EXPIRES_IN` controls the token lifetime and the cookie max age.

## Cookie strategy

The API sets the cookie with these properties:

- `httpOnly: true`
- `secure: true` in production
- `sameSite: "lax"`
- `path: "/"`
- `maxAge` derived from `JWT_EXPIRES_IN`

This keeps the session in a secure cookie while preserving browser compatibility for the local development setup.

## Password hashing

User passwords are never stored as plaintext. The API uses bcrypt with a cost factor of 12.

- Passwords are normalized to lowercase for email addresses only.
- The password itself is never logged or returned to the client.
- The user object returned by auth endpoints excludes `passwordHash`.

## Authentication middleware

Protected routes use `requireAuth` to:

1. Read the JWT from the auth cookie.
2. Verify the token signature and expiration.
3. Load the user by the token's `userId`.
4. Attach the authenticated user to `req.user`.
5. Reject unauthenticated requests with HTTP 401.

This pattern ensures route-level authorization is derived from the authenticated session, not from request body values.

## User ownership model

`UserProfile` and `Workout` rows are both scoped to the authenticated user via `userId`.

- Profile reads, creates, and updates are always limited to `req.user.id`.
- Workout reads, edits, deletions, and completion checks require `userId` ownership.
- Future user-owned models such as sleep, progress, and food log data can follow the same pattern.

## Local development environment variables

The backend must have the following environment variables configured in `apps/api/.env` or the shell environment:

| Variable | Required | Example |
| --- | --- | --- |
| `DATABASE_URL` | Yes | `postgresql://mygymbro_user:change_me_please@localhost:5432/mygymbro` |
| `JWT_SECRET` | Yes | `local-dev-secret-change-in-production-9f8a7b6c` |
| `JWT_EXPIRES_IN` | Yes | `7d` |
| `WEB_ORIGIN` | Yes | `http://localhost:5173` |
| `PORT` | Yes for local dev | `5000` |
| `NODE_ENV` | Optional | `development` |

The frontend uses `VITE_API_URL` to reach the API, and the backend uses `WEB_ORIGIN` for the allowed CORS origin.
