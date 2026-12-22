const http = require("http");
const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const { Pool } = require("pg");

const PORT = Number(process.env.PORT || 3000);
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "data.json");
const PUBLIC_DIR = path.join(__dirname, "public");
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

if (process.env.NODE_ENV === "production" && !pool) {
  throw new Error("DATABASE_URL must be set in production.");
}

function readLocalTasks() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

function saveLocalTasks(tasks) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
}

async function listTasks() {
  if (!pool) return readLocalTasks();

  const result = await pool.query(
    `SELECT id, title, subject, completed, created_at AS "createdAt"
     FROM tasks
     ORDER BY created_at DESC, id DESC`
  );
  return result.rows;
}

async function createTask(title, subject) {
  const task = {
    id: randomUUID(),
    title: title.slice(0, 120),
    subject: String(subject || "General").slice(0, 40),
    completed: false,
    createdAt: new Date().toISOString()
  };

  if (!pool) {
    const tasks = readLocalTasks();
    tasks.unshift(task);
    saveLocalTasks(tasks);
    return task;
  }

  const result = await pool.query(
    `INSERT INTO tasks (id, title, subject, completed, created_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, title, subject, completed, created_at AS "createdAt"`,
    [task.id, task.title, task.subject, task.completed, task.createdAt]
  );
  return result.rows[0];
}

async function toggleTask(id) {
  if (!pool) {
    const tasks = readLocalTasks();
    const task = tasks.find(item => item.id === id);
    if (!task) return null;
    task.completed = !task.completed;
    saveLocalTasks(tasks);
    return task;
  }

  const result = await pool.query(
    `UPDATE tasks
     SET completed = NOT completed
     WHERE id = $1
     RETURNING id, title, subject, completed, created_at AS "createdAt"`,
    [id]
  );
  return result.rows[0] || null;
}

async function deleteTask(id) {
  if (!pool) {
    const tasks = readLocalTasks();
    const index = tasks.findIndex(item => item.id === id);
    if (index === -1) return false;
    tasks.splice(index, 1);
    saveLocalTasks(tasks);
    return true;
  }

  const result = await pool.query("DELETE FROM tasks WHERE id = $1", [id]);
  return result.rowCount > 0;
}

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      completed BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS app_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const migration = await client.query(
      `INSERT INTO app_migrations (name)
       VALUES ('import-initial-json-tasks')
       ON CONFLICT (name) DO NOTHING
       RETURNING name`
    );

    if (migration.rowCount > 0) {
      for (const task of readLocalTasks()) {
        await client.query(
          `INSERT INTO tasks (id, title, subject, completed, created_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO NOTHING`,
          [
            String(task.id),
            String(task.title),
            String(task.subject || "General"),
            Boolean(task.completed),
            task.createdAt || new Date().toISOString()
          ]
        );
      }
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => body += chunk);
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (url.pathname === "/api/tasks" && req.method === "GET") {
      return sendJson(res, 200, await listTasks());
    }

    if (url.pathname === "/api/tasks" && req.method === "POST") {
      let body;
      try {
        body = await readRequestBody(req);
      } catch {
        return sendJson(res, 400, { error: "Could not read the request." });
      }

      const title = String(body.title || "").trim();
      if (!title) return sendJson(res, 400, { error: "Task title is required." });

      const task = await createTask(title, body.subject);
      return sendJson(res, 201, task);
    }

    const taskRoute = url.pathname.match(/^\/api\/tasks\/([^/]+)$/);
    if (taskRoute) {
      const id = decodeURIComponent(taskRoute[1]);

      if (req.method === "PATCH") {
        const task = await toggleTask(id);
        if (!task) return sendJson(res, 404, { error: "Task not found." });
        return sendJson(res, 200, task);
      }

      if (req.method === "DELETE") {
        const deleted = await deleteTask(id);
        if (!deleted) return sendJson(res, 404, { error: "Task not found." });
        res.writeHead(204);
        return res.end();
      }
    }

    const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
    const filePath = path.normalize(path.join(PUBLIC_DIR, requestedPath));
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }

    fs.readFile(filePath, (error, content) => {
      if (error) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        return res.end("Page not found");
      }
      const ext = path.extname(filePath);
      const types = {
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8"
      };
      res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
      res.end(content);
    });
  } catch (error) {
    console.error(`${req.method} ${url.pathname} failed:`, error);
    if (!res.headersSent) {
      sendJson(res, 500, { error: "Could not complete the request." });
    }
  }
});

async function start() {
  if (pool) await initializeDatabase();

  server.listen(PORT, () => {
    console.log(`Study Planner is running on port ${PORT}`);
  });
}

start().catch(async error => {
  console.error("Could not start Study Planner:", error);
  if (pool) await pool.end();
  process.exitCode = 1;
});
