# Deployment and smoke checks

## Supabase

Create a Supabase project for TypeRace. Run [the repository schema](../server/supabase/schema.sql) in the SQL Editor before seeding. Use the project's API URL in `SUPABASE_URL` and its service role key in `SUPABASE_SERVICE_ROLE_KEY`. Keep the service role key in the backend environment. Seed the sample accounts only in a dedicated demo project.

## Backend on Render

Create a Node web service linked to the team repository. Keep the service root at the repository root so the server package’s local root dependency is available. Set the build command to `npm ci --prefix server`, the start command to `npm --prefix server start`, and the health check path to `/api/v1/health`. Use one backend instance because Socket.io room state is in memory. [Render Express setup](https://render.com/docs/deploy-node-express-app)

Set `NODE_ENV=production`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and a generated `JWT_SECRET` in the service settings. Set `CLIENT_URL` to the final frontend origin, with no path or trailing slash. The service supplies its own `PORT`.

## Frontend on Vercel

Import the same repository, leave its root at the repository root, select the Vite framework, and set the install command to `npm ci --prefix client`, the build command to `npm run build`, and the output directory to `client/dist`. Set `VITE_API_URL` to the deployed backend origin followed by `/api/v1`, and `VITE_SOCKET_URL` to the deployed backend origin. Add an SPA rewrite at the Vercel project root so direct links such as `/race/ABC123` and `/u/neha` load React Router. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite)

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

## Smoke checks

1. Open `GET /api/v1/health` on the deployed backend.
2. Load the frontend and login via the linked seeded database. Open `/u/neha` directly in a new window.
3. Open an invite link directly in a different browser profile and join as a guest. Verify both sockets receive the same countdown.
4. Finish a practice run. Verify the result shape and visible server-verified badge. Review a stored replay from the admin panel.
5. Verify the client routes at 360 px, then record both URLs and the demo video link in the README.
