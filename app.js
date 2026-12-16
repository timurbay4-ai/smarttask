"use strict";

const taskKey = "smarttask.tasks.v1";
const themeKey = "smarttask.theme.v1";
const priorityNames = new Map([["low", "Past"], ["medium", "O‘rta"], ["high", "Yuqori"]]);
const byId = (id) => document.getElementById(id);
const form = byId("task-form");
const fields = form.elements;
const taskDialog = byId("task-dialog");
const deleteDialog = byId("delete-dialog");
const taskList = byId("task-list");
const search = byId("search");
const filters = [...document.querySelectorAll("[data-filter]")];
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const months = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
let filter = "all";
let editingId = null;
let deletingId = null;
let toastTimer;
let preferredTheme = null;
let today = "";
let tasks = readTasks();

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < "1900-01-01") return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function storageMessage(message) {
  const banner = byId("storage-error");
  banner.textContent = message;
  banner.hidden = !message;
}

function readTasks() {
  try {
    const records = JSON.parse(localStorage.getItem(taskKey) ?? "[]");
    if (!Array.isArray(records)) throw new TypeError("Invalid task list");
    const ids = new Set();
    const valid = records.filter((task) => {
      const validTask = task && typeof task.id === "string" && task.id && !ids.has(task.id)
        && typeof task.title === "string" && task.title.trim() && task.title.length <= 100
        && typeof task.description === "string" && task.description.length <= 500
        && typeof task.due === "string" && (!task.due || validDate(task.due))
        && priorityNames.has(task.priority) && typeof task.completed === "boolean";
      if (validTask) ids.add(task.id);
      return validTask;
    });
    storageMessage(valid.length === records.length ? "" : "Saqlangan ayrim vazifalarni o‘qib bo‘lmadi.");
    return valid;
  } catch {
    storageMessage("Saqlangan vazifalarni o‘qib bo‘lmadi. Brauzer xotirasi sozlamalarini tekshiring.");
    return [];
  }
}

function commit(next, dialog) {
  try {
    localStorage.setItem(taskKey, JSON.stringify(next));
  } catch {
    const message = "O‘zgarishni saqlab bo‘lmadi. Brauzer xotirasi sozlamalarini tekshiring.";
    storageMessage(message);
    if (dialog) {
      const error = dialog.querySelector(".save-error");
      error.textContent = message;
      error.hidden = false;
    } else notify(message);
    return false;
  }
  tasks = next;
  storageMessage("");
  return true;
}

function formatDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return `${day}-${months[month - 1]}, ${year}`;
}

function updateToday() {
  const now = new Date();
  today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");
  byId("today").dateTime = today;
  byId("today").textContent = formatDate(today);
}

function renderStats() {
  const completed = tasks.filter((task) => task.completed).length;
  const percentage = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  byId("total").textContent = tasks.length;
  byId("pending").textContent = tasks.length - completed;
  byId("done").textContent = completed;
  byId("progress-number").textContent = `${percentage}%`;
  byId("progress").value = percentage;
  byId("progress-ring").style.setProperty("--value", `${percentage}%`);
}

function normalize(value) {
  return value.toLowerCase().replace(/[’‘ʻʼ`]/g, "'").trim();
}

function taskRow(task) {
  const row = byId("task-template").content.firstElementChild.cloneNode(true);
  row.dataset.taskId = task.id;
  row.classList.toggle("completed", task.completed);
  const check = row.querySelector(".task-check");
  check.checked = task.completed;
  check.setAttribute("aria-label", `Bajarildi: ${task.title}`);
  row.querySelector(".task-name").textContent = task.title;
  const description = row.querySelector(".task-description");
  description.textContent = task.description;
  description.hidden = !task.description;
  const priority = row.querySelector(".priority");
  priority.textContent = priorityNames.get(task.priority);
  priority.classList.add(task.priority);
  const date = row.querySelector(".task-date");
  date.textContent = task.due ? formatDate(task.due) : "Muddatsiz";
  if (task.due) date.dateTime = task.due;
  date.classList.toggle("overdue", Boolean(task.due && task.due < today && !task.completed));
  row.querySelector(".edit").setAttribute("aria-label", `Tahrirlash: ${task.title}`);
  row.querySelector(".delete").setAttribute("aria-label", `O‘chirish: ${task.title}`);
  return row;
}

function render() {
  updateToday();
  renderStats();
  const query = normalize(search.value);
  const visible = tasks.filter((task) => {
    const status = task.completed ? "done" : "pending";
    return (filter === "all" || filter === status)
      && [task.title, task.description].some((value) => normalize(value).includes(query));
  });
  taskList.replaceChildren(...visible.map(taskRow));
  taskList.hidden = !visible.length;
  byId("result-count").textContent = `${visible.length} ta vazifa`;
  byId("empty").hidden = Boolean(visible.length);
  const filtered = Boolean(query || filter !== "all");
  byId("empty-title").textContent = filtered ? "Mos vazifa topilmadi" : "Hozircha vazifa yo‘q";
  byId("empty-text").textContent = filtered ? "Qidiruv yoki filtrni o‘zgartiring." : "Birinchi vazifangizni qo‘shib, ishni boshlang.";
  byId("empty-action").textContent = filtered ? "Filtrlarni tozalash" : "Vazifa qo‘shish";
  for (const button of filters) button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
}

function notify(message) {
  clearTimeout(toastTimer);
  byId("toast").textContent = message;
  toastTimer = setTimeout(() => { byId("toast").textContent = ""; }, 3200);
}

function showFieldError(field, id, message) {
  const error = byId(id);
  error.textContent = message;
  error.hidden = !message;
  fields[field].setAttribute("aria-invalid", String(Boolean(message)));
}

function openEditor(task) {
  editingId = task?.id ?? null;
  form.reset();
  showFieldError("title", "name-error", "");
  showFieldError("due", "date-error", "");
  taskDialog.querySelector(".save-error").hidden = true;
  byId("dialog-title").textContent = task ? "Vazifani tahrirlash" : "Yangi vazifa";
  if (task) {
    fields.title.value = task.title;
    fields.description.value = task.description;
    fields.due.value = task.due;
    fields.priority.value = task.priority;
  }
  taskDialog.showModal();
  fields.title.focus();
}

fields.title.addEventListener("input", () => showFieldError("title", "name-error", ""));
fields.due.addEventListener("input", () => showFieldError("due", "date-error", ""));

function focusTask(id, control) {
  const row = [...taskList.children].find((item) => item.dataset.taskId === id);
  (row?.querySelector(control) ?? byId("tasks-title")).focus({ preventScroll: true });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = fields.title.value.trim();
  const description = fields.description.value.trim();
  const due = fields.due.value;
  const priority = fields.priority.value;
  const nameError = title && title.length <= 100 ? "" : "Vazifa nomini kiriting (1–100 belgi).";
  const dateError = fields.due.validity.badInput || (due && !validDate(due)) ? "1900–9999 yillar oralig‘ida haqiqiy sanani kiriting." : "";
  showFieldError("title", "name-error", nameError);
  showFieldError("due", "date-error", dateError);
  if (nameError || dateError) {
    fields[nameError ? "title" : "due"].focus();
    return;
  }
  const latest = readTasks();
  const original = latest.find((task) => task.id === editingId);
  if (editingId && !original) {
    taskDialog.close();
    tasks = latest;
    render();
    notify("Vazifa ro‘yxatdan olib tashlangan.");
    return;
  }
  const values = { title, description, due, priority };
  const updated = original ? { ...original, ...values } : { id: crypto.randomUUID(), ...values, completed: false };
  const next = original ? latest.map((task) => task.id === editingId ? updated : task) : [updated, ...latest];
  if (!commit(next, taskDialog)) return;
  taskDialog.close();
  if (!original) {
    filter = "all";
    search.value = "";
  }
  render();
  if (original) focusTask(updated.id, ".edit");
  notify(original ? "Vazifa yangilandi." : "Yangi vazifa qo‘shildi.");
});

taskList.addEventListener("change", (event) => {
  if (!event.target.matches(".task-check")) return;
  const id = event.target.closest(".task-row").dataset.taskId;
  const completed = event.target.checked;
  const latest = readTasks();
  if (!latest.some((task) => task.id === id)) {
    tasks = latest;
    render();
    focusTask(id, ".task-check");
    return;
  }
  const next = latest.map((task) => task.id === id ? { ...task, completed } : task);
  if (commit(next)) notify(completed ? "Vazifa bajarilgan deb belgilandi." : "Vazifa jarayonga qaytarildi.");
  render();
  focusTask(id, ".task-check");
});

taskList.addEventListener("click", (event) => {
  const action = event.target.closest(".edit, .delete");
  if (!action) return;
  const task = tasks.find((item) => item.id === action.closest(".task-row").dataset.taskId);
  if (action.matches(".edit")) {
    openEditor(task);
    return;
  }
  deletingId = task.id;
  byId("delete-text").textContent = `«${task.title}» vazifasini o‘chirmoqchimisiz?`;
  deleteDialog.querySelector(".save-error").hidden = true;
  deleteDialog.showModal();
});

byId("delete-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const next = readTasks().filter((task) => task.id !== deletingId);
  if (!commit(next, deleteDialog)) return;
  deleteDialog.close();
  render();
  byId("tasks-title").focus({ preventScroll: true });
  notify("Vazifa o‘chirildi.");
});

function readTheme() {
  try {
    const theme = localStorage.getItem(themeKey);
    return theme === "dark" || theme === "light" ? theme : null;
  } catch {
    return null;
  }
}

function renderTheme() {
  const dark = preferredTheme === "dark" || (!preferredTheme && systemTheme.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  byId("theme").setAttribute("aria-pressed", String(dark));
  byId("theme-icon").textContent = dark ? "☀" : "☾";
  byId("theme-text").textContent = dark ? "Yorug‘ rejim" : "Tungi rejim";
}

byId("theme").addEventListener("click", () => {
  preferredTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  renderTheme();
  try {
    localStorage.setItem(themeKey, preferredTheme);
  } catch {
    notify("Rejim tanlovini keyingi tashrif uchun saqlab bo‘lmadi.");
  }
});

systemTheme.addEventListener("change", renderTheme);
byId("add-task").addEventListener("click", () => openEditor());
byId("empty-action").addEventListener("click", () => {
  if (!search.value.trim() && filter === "all") {
    openEditor();
    return;
  }
  filter = "all";
  search.value = "";
  render();
  search.focus();
});

for (const button of document.querySelectorAll("dialog .close, dialog .cancel")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}
for (const button of filters) {
  button.addEventListener("click", () => {
    filter = button.dataset.filter;
    render();
  });
}

search.addEventListener("input", render);
window.addEventListener("storage", (event) => {
  if (!event.key || event.key === taskKey) {
    tasks = readTasks();
    render();
  }
  if (!event.key || event.key === themeKey) {
    preferredTheme = readTheme();
    renderTheme();
  }
});
window.addEventListener("focus", () => {
  const previousDate = today;
  updateToday();
  if (today !== previousDate) render();
});
preferredTheme = readTheme();
renderTheme();
render();
