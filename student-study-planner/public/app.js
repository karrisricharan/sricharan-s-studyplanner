// Frontend JavaScript: sends HTTP requests to the backend and updates the page.
const taskForm = document.querySelector("#taskForm");
const taskTitle = document.querySelector("#taskTitle");
const subjectInput = document.querySelector("#subject");
const taskList = document.querySelector("#taskList");
const message = document.querySelector("#message");

document.querySelector("#today").textContent =
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date());

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Something went wrong.");
  }
  return response.status === 204 ? null : response.json();
}

async function loadTasks() {
  try {
    const tasks = await request("/api/tasks");
    renderTasks(tasks);
  } catch (error) {
    taskList.innerHTML = `<p class="empty">Could not load tasks. Is the server running?</p>`;
  }
}

function renderTasks(tasks) {
  document.querySelector("#totalCount").textContent = tasks.length;
  document.querySelector("#doneCount").textContent = tasks.filter(t => t.completed).length;
  document.querySelector("#remainingCount").textContent = tasks.filter(t => !t.completed).length;

  if (tasks.length === 0) {
    taskList.innerHTML = '<p class="empty">No tasks yet. Add your first study task above.</p>';
    return;
  }

  taskList.replaceChildren();
  for (const task of tasks) {
    const item = document.createElement("article");
    item.className = `task ${task.completed ? "completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "check";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `Mark ${task.title} as completed`);
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const info = document.createElement("div");
    info.className = "task-info";
    const title = document.createElement("div");
    title.className = "task-title";
    title.textContent = task.title;
    const subject = document.createElement("div");
    subject.className = "task-subject";
    subject.textContent = task.subject;
    info.append(title, subject);

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => deleteTask(task.id));

    item.append(checkbox, info, deleteButton);
    taskList.append(item);
  }
}

taskForm.addEventListener("submit", async event => {
  event.preventDefault(); // Stops the browser from reloading the page.
  const title = taskTitle.value.trim();
  if (!title) return;
  try {
    await request("/api/tasks", {
      method: "POST",
      body: JSON.stringify({ title, subject: subjectInput.value })
    });
    taskTitle.value = "";
    message.textContent = "Task saved successfully.";
    await loadTasks();
  } catch (error) {
    message.textContent = error.message;
  }
});

async function toggleTask(id) {
  try {
    await request(`/api/tasks/${encodeURIComponent(id)}`, { method: "PATCH" });
    await loadTasks();
  } catch (error) { message.textContent = error.message; }
}

async function deleteTask(id) {
  try {
    await request(`/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadTasks();
  } catch (error) { message.textContent = error.message; }
}

loadTasks(); // Runs when the page first opens.
