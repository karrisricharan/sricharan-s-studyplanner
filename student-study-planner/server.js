// A tiny backend built with Node.js' built-in modules (no extra packages needed).
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = 3000;
const DATA_FILE = path.join(__dirname, "data.json");
const PUBLIC_DIR = path.join(__dirname, "public");

function readTasks() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return [];
  }
}

function saveTasks(tasks) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2));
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

  // API routes: the browser uses these to read and change saved tasks.
  if (url.pathname === "/api/tasks" && req.method === "GET") {
    return sendJson(res, 200, readTasks());
  }

  if (url.pathname === "/api/tasks" && req.method === "POST") {
    try {
      const body = await readRequestBody(req);
      const title = String(body.title || "").trim();
      if (!title) return sendJson(res, 400, { error: "Task title is required." });

      const tasks = readTasks();
      const task = {
        id: Date.now().toString(),
        title: title.slice(0, 120),
        subject: String(body.subject || "General").slice(0, 40),
        completed: false,
        createdAt: new Date().toISOString()
      };
      tasks.unshift(task);
      saveTasks(tasks);
      return sendJson(res, 201, task);
    } catch {
      return sendJson(res, 400, { error: "Could not read the request." });
    }
  }

  const taskRoute = url.pathname.match(/^\/api\/tasks\/([^/]+)$/);
  if (taskRoute) {
    const id = decodeURIComponent(taskRoute[1]);
    const tasks = readTasks();
    const index = tasks.findIndex(task => task.id === id);

    if (index === -1) return sendJson(res, 404, { error: "Task not found." });

    if (req.method === "PATCH") {
      tasks[index].completed = !tasks[index].completed;
      saveTasks(tasks);
      return sendJson(res, 200, tasks[index]);
    }

    if (req.method === "DELETE") {
      tasks.splice(index, 1);
      saveTasks(tasks);
      res.writeHead(204);
      return res.end();
    }
  }

  // Serve the frontend files.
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
});

server.listen(PORT, () => {
  console.log(`Study Planner is running at http://localhost:${PORT}`);
});