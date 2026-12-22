# Student Study Planner

A small full-stack study planner with a browser frontend and Node.js API.

## Requirements
- Install Node.js (the LTS version is recommended).
- Open this folder in VS Code.

## Run locally
1. Run `node --version` to check Node.js is installed.
2. Run `npm install`.
3. Run `npm start`.
4. Open **http://localhost:3000** in your browser.

When `DATABASE_URL` is unset, tasks are stored in `data.json` for local
development.

## Storage and deployment

When `DATABASE_URL` is set, the server stores tasks in PostgreSQL and creates
the `tasks` table automatically. Use this for deployment: hosted app
filesystems can be replaced when a service restarts or redeploys. Production
startup requires `DATABASE_URL`; it will not silently fall back to the
temporary local file.

To deploy on Render:
1. Create a PostgreSQL database.
2. Set the web service's `DATABASE_URL` environment variable to the database's
   connection string (use the internal connection string when the database and
   web service are in the same Render region).
3. Deploy the web service. The server creates the table when it starts.

Keep the connection string in the hosting provider's environment settings, not
in source control. On first startup with a database, the checked-in
`data.json` is imported once. Changes that existed only on Render's temporary
filesystem cannot be recovered after they have been discarded.

## Explore the project

- `public/index.html` — page structure and form.
- `public/style.css` — visual design.
- `public/app.js` — browser-side JavaScript; uses `fetch()` to call the backend.
- `server.js` — Node.js backend; receives API requests, serves the website, and
  uses PostgreSQL or local JSON storage.
- `data.json` — local-development task data when `DATABASE_URL` is unset.

## Follow one request

When you add a task:
1. The form event runs in `public/app.js`.
2. `fetch()` sends a POST request to `/api/tasks`.
3. `server.js` receives the request and reads its JSON body.
4. The backend saves the task to PostgreSQL in deployment, or to `data.json`
   for local development.
5. The backend sends a JSON response.
6. The frontend calls `loadTasks()` and redraws the task list.

`localhost` means the server is running on your own computer. Port `3000` is
the local communication endpoint used by this project.

This starter project has no login system. Anyone who can reach the deployed
site can access and modify its task list.
