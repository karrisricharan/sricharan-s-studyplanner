# Student Study Planner

A small full-stack website for learning how a browser, frontend, backend, HTTP requests and file storage work together.

## Requirements
- Install Node.js (the LTS version is recommended).
- Open this folder in Visual Studio Code.

## Run it
1. Open the project folder in VS Code.
2. Open Terminal → New Terminal.
3. Run `node --version` to check Node.js is installed.
4. Run `npm start`.
5. Open **http://localhost:3000** in your browser.

No extra npm packages are required.

## Explore the project

- `public/index.html` — page structure and form.
- `public/style.css` — visual design.
- `public/app.js` — browser-side JavaScript; uses `fetch()` to call the backend.
- `server.js` — Node.js backend; receives API requests and serves the website files.
- `data.json` — saved task data.

## Try this experiment
1. Add a task in the website.
2. Open `data.json` in VS Code. You should see the saved task.
3. Mark the task complete and check the file again.
4. Refresh the browser. The task should still be there.

## Follow one request

When you add a task:
1. The form event runs in `public/app.js`.
2. `fetch()` sends a POST request to `/api/tasks`.
3. `server.js` receives the request and reads its JSON body.
4. The backend adds a task and writes the updated list to `data.json`.
5. The backend sends a JSON response.
6. The frontend calls `loadTasks()` and redraws the task list.

`localhost` means the server is running on your own computer. Port `3000` is the local communication endpoint used by this project.

This is an educational starter project, not a production-ready app. It has no login system, database server, or deployment security setup.
