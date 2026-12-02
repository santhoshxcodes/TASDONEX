
"use strict";

/* =========================================
   TASDONEX — APPLICATION CORE
   Developer: SANTHOSH.R
========================================= */

const $ = id => document.getElementById(id);
const DB = {
  users: "tasdonex_users",
  tasks: "tasdonex_tasks",
  session: "tasdonex_session",
  theme: "tasdonex_theme"
};

const ADMIN = {
  email: "admin@tasdonex.local",
  password: "Admin@12345"
};

let currentUser = null;
let authMode = "login";
let activePage = "dashboard";
let taskFilter = "All Tasks";
let sortMode = "date";
let charts = {};
let selectedAdminUser = null;
let confirmCallback = null;

const read = (key, fallback = []) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
};

const write = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const getUsers = () => read(DB.users);
const getTasks = () => read(DB.tasks);

function getUserTasks(userId = currentUser?.id) {
  return getTasks().filter(t => t.userId === userId);
}

function updateTask(task) {
  const tasks = getTasks();
  const index = tasks.findIndex(t => t.id === task.id);
  if (index < 0) return false;
  tasks[index] = task;
  write(DB.tasks, tasks);
  return true;
}

function updateActivity() {
  if (!currentUser || currentUser.role === "admin") return;
  const users = getUsers();
  const index = users.findIndex(u => u.id === currentUser.id);
  if (index < 0) return;
  users[index].lastActivity = new Date().toISOString();
  write(DB.users, users);
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#039;"
  })[char]);
}

function uid() {
  return crypto.randomUUID?.() ||
    Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function formatDate(date) {
  if (!date) return "No date";
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  });
}

function isOverdue(task) {
  return !task.completed && task.dueDate < today();
}

function toast(message, type = "success") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  $("toastContainer").appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function showConfirm(title, message, callback, buttonText = "Delete") {
  $("confirmTitle").textContent = title;
  $("confirmMessage").textContent = message;
  $("confirmAction").textContent = buttonText;
  confirmCallback = callback;
  $("confirmModal").classList.remove("hidden");
}

$("confirmCancel").addEventListener("click", () => {
  $("confirmModal").classList.add("hidden");
  confirmCallback = null;
});

$("confirmAction").addEventListener("click", () => {
  if (confirmCallback) confirmCallback();
  $("confirmModal").classList.add("hidden");
  confirmCallback = null;
});

function closeModal(id) {
  $(id)?.classList.add("hidden");
}

document.querySelectorAll(".close-modal").forEach(btn => {
  btn.addEventListener("click", () => closeModal(btn.dataset.close));
});

document.querySelectorAll(".modal-overlay").forEach(overlay => {
  overlay.addEventListener("click", e => {
    if (e.target === overlay) overlay.classList.add("hidden");
  });
});

/* =========================================
   AUTHENTICATION
========================================= */

document.querySelectorAll("[data-auth]").forEach(btn => {
  btn.addEventListener("click", () => setAuthMode(btn.dataset.auth));
});

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll("[data-auth]").forEach(b => {
    b.classList.toggle("active", b.dataset.auth === mode);
  });

  $("nameField").classList.toggle("hidden", mode !== "register");
  $("emailLabel").textContent = mode === "admin" ? "Admin email" : "Email address";
  $("authSubmit").innerHTML =
    mode === "register" ? 'Create Account <i class="fa-solid fa-user-plus"></i>' :
    mode === "admin" ? 'Admin Login <i class="fa-solid fa-shield"></i>' :
    'Login <i class="fa-solid fa-arrow-right"></i>';
  $("authError").textContent = "";
}

$("passwordToggle").addEventListener("click", () => {
  const input = $("authPassword");
  input.type = input.type === "password" ? "text" : "password";
  $("passwordToggle").innerHTML = input.type === "password"
    ? '<i class="fa-regular fa-eye"></i>'
    : '<i class="fa-regular fa-eye-slash"></i>';
});

$("authForm").addEventListener("submit", e => {
  e.preventDefault();

  const email = $("authEmail").value.trim().toLowerCase();
  const password = $("authPassword").value;
  const name = $("authName").value.trim();
  const error = $("authError");
  error.textContent = "";

  if (!email || !password) {
    error.textContent = "Please fill in all required fields.";
    return;
  }

  if (authMode === "admin") {
    if (email === ADMIN.email && password === ADMIN.password) {
      currentUser = {
        id: "tasdonex-admin",
        name: "Administrator",
        email: ADMIN.email,
        role: "admin"
      };
      startApp();
    } else {
      error.textContent = "Invalid administrator credentials.";
    }
    return;
  }

  const users = getUsers();

  if (authMode === "register") {
    if (name.length < 2) {
      error.textContent = "Please enter a valid name.";
      return;
    }
    if (password.length < 6) {
      error.textContent = "Password must contain at least 6 characters.";
      return;
    }
    if (users.some(u => u.email === email)) {
      error.textContent = "This email is already registered.";
      return;
    }

    const user = {
      id: uid(),
      name,
      email,
      password,
      role: "user",
      avatar: "",
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString()
    };

    users.push(user);
    write(DB.users, users);
    currentUser = user;
    toast("Account created successfully!");
    startApp();
    return;
  }

  const user = users.find(u => u.email === email && u.password === password);

  if (!user) {
    error.textContent = "Incorrect email or password.";
    return;
  }

  currentUser = user;
  startApp();
});

function startApp() {
  updateActivity();
  write(DB.session, {
    id: currentUser.id,
    role: currentUser.role
  });

  $("authScreen").classList.add("hidden");
  $("app").classList.remove("hidden");

  $("adminNavigation").classList.toggle("hidden", currentUser.role !== "admin");
  $("logoutBtn").classList.remove("hidden");

  if (currentUser.role === "admin") {
    $("topUserName").textContent = "Administrator";
  } else {
    $("topUserName").textContent = currentUser.name;
  }

  updateTopProfile();
  navigate("dashboard");
}

function logout() {
  localStorage.removeItem(DB.session);
  currentUser = null;
  selectedAdminUser = null;
  destroyCharts();
  $("app").classList.add("hidden");
  $("authScreen").classList.remove("hidden");
  $("authForm").reset();
  setAuthMode("login");
  $("sidebar").classList.remove("open");
  toast("Logged out successfully.");
}

$("logoutBtn").addEventListener("click", logout);

function updateTopProfile() {
  if (!currentUser) return;
  const avatar = $("topAvatar");
  if (currentUser.avatar) {
    avatar.innerHTML = `<img src="${currentUser.avatar}" alt="Profile">`;
  } else {
    avatar.textContent = currentUser.name.charAt(0).toUpperCase();
  }
  $("topUserName").textContent = currentUser.name;
}

$("userMenuBtn").addEventListener("click", () => navigate("profile"));

/* =========================================
   NAVIGATION
========================================= */

const pageNames = {
  dashboard: ["Dashboard", "Your productivity overview"],
  tasks: ["My Tasks", "Organize and manage your tasks"],
  calendar: ["Calendar", "Your date-based schedule"],
  analytics: ["Analytics", "Track your productivity"],
  profile: ["Profile", "Manage your personal information"],
  settings: ["Settings", "Customize your workspace"],
  admin: ["Admin Panel", "Manage TASDONEX accounts"]
};

document.querySelectorAll("[data-page]").forEach(btn => {
  btn.addEventListener("click", () => navigate(btn.dataset.page));
});

$("menuBtn").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
});

function navigate(page) {
  if (!currentUser) return;
  if (page === "admin" && currentUser.role !== "admin") {
    toast("Admin access required.", "error");
    return;
  }

  activePage = page;
  document.querySelectorAll("[data-page]").forEach(b => {
    b.classList.toggle("active", b.dataset.page === page);
  });

  $("pageHeading").textContent = pageNames[page][0];
  $("pageSubheading").textContent = pageNames[page][1];
  $("sidebar").classList.remove("open");

  destroyCharts();

  const renderers = {
    dashboard: renderDashboard,
    tasks: renderTasks,
    calendar: renderCalendar,
    analytics: renderAnalytics,
    profile: renderProfile,
    settings: renderSettings,
    admin: renderAdmin
  };

  if (renderers[page]) renderers[page]();
}

/* =========================================
   TASK MANAGEMENT
========================================= */

function openTaskModal(task = null) {
  $("taskForm").reset();
  $("taskId").value = task?.id || "";
  $("taskModalTitle").textContent = task ? "Edit Task" : "Create Task";
  $("taskTitle").value = task?.title || "";
  $("taskDescription").value = task?.description || "";
  $("taskDate").value = task?.dueDate || today();
  $("taskPriority").value = task?.priority || "Medium";
  $("taskCategory").value = task?.category || "Personal";
  $("taskModal").classList.remove("hidden");
  $("taskTitle").focus();
}

$("taskForm").addEventListener("submit", e => {
  e.preventDefault();
  if (currentUser.role !== "user") return;

  const title = $("taskTitle").value.trim();
  const dueDate = $("taskDate").value;
  if (!title || !dueDate) {
    toast("Please complete required fields.", "error");
    return;
  }

  const tasks = getTasks();
  const id = $("taskId").value;
  const existing = tasks.find(t => t.id === id && t.userId === currentUser.id);

  if (id && !existing) {
    toast("Task could not be found.", "error");
    return;
  }

  if (existing) {
    existing.title = title;
    existing.description = $("taskDescription").value.trim();
    existing.dueDate = dueDate;
    existing.priority = $("taskPriority").value;
    existing.category = $("taskCategory").value;
    existing.updatedAt = new Date().toISOString();
  } else {
    tasks.push({
      id: uid(),
      userId: currentUser.id,
      title,
      description: $("taskDescription").value.trim(),
      dueDate,
      priority: $("taskPriority").value,
      category: $("taskCategory").value,
      completed: false,
      createdAt: new Date().toISOString()
    });
  }

  write(DB.tasks, tasks);
  updateActivity();
  closeModal("taskModal");
  toast(existing ? "Task updated!" : "Task created!");
  navigate(activePage);
});

function toggleTask(id) {
  const task = getUserTasks().find(t => t.id === id);
  if (!task) return;
  task.completed = !task.completed;
  task.completedAt = task.completed ? new Date().toISOString() : null;
  updateTask(task);
  updateActivity();
  toast(task.completed ? "Task completed!" : "Task reopened!");
  navigate(activePage);
}

function deleteTask(id) {
  showConfirm(
    "Delete this task?",
    "This task will be permanently removed.",
    () => {
      write(DB.tasks, getTasks().filter(t =>
        !(t.id === id && t.userId === currentUser.id)
      ));
      updateActivity();
      toast("Task deleted.");
      navigate(activePage);
    }
  );
}

function taskActions(task) {
  return `
    <div class="task-actions">
      <button data-action="edit" data-id="${task.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
      <button data-action="delete" data-id="${task.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
    </div>`;
}

function bindTaskActions(container = document) {
  container.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const task = getUserTasks().find(t => t.id === btn.dataset.id);
      if (!task) return;
      if (btn.dataset.action === "edit") openTaskModal(task);
      if (btn.dataset.action === "delete") deleteTask(task.id);
    });
  });

  container.querySelectorAll("[data-toggle-task]").forEach(input => {
    input.addEventListener("change", () => toggleTask(input.dataset.toggleTask));
  });
}

function taskRow(task) {
  return `
    <div class="task-row">
      <input type="checkbox" class="task-check" data-toggle-task="${task.id}" ${task.completed ? "checked" : ""}>
      <div class="task-info ${task.completed ? "done" : ""}">
        <h4>${escapeHTML(task.title)}</h4>
        <p><i class="fa-regular fa-calendar"></i> ${formatDate(task.dueDate)} · ${escapeHTML(task.category)}</p>
      </div>
      <span class="priority ${task.priority}">${task.priority}</span>
      ${taskActions(task)}
    </div>`;
}

function taskCard(task) {
  return `
    <article class="task-card glass">
      <div class="task-card-top">
        <span class="priority ${task.priority}">${task.priority} Priority</span>
        <div class="task-card-actions">
          <button data-action="edit" data-id="${task.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button data-action="delete" data-id="${task.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
      <div style="display:flex;gap:10px;align-items:flex-start">
        <input type="checkbox" class="task-check" data-toggle-task="${task.id}" ${task.completed ? "checked" : ""}>
        <div style="flex:1;min-width:0">
          <h3 style="${task.completed ? "text-decoration:line-through;opacity:.6" : ""}">${escapeHTML(task.title)}</h3>
          <p>${escapeHTML(task.description || "No description added.")}</p>
        </div>
      </div>
      <div class="task-meta">
        <span class="${isOverdue(task) ? "overdue" : ""}"><i class="fa-regular fa-calendar"></i>${formatDate(task.dueDate)}</span>
        <span>${escapeHTML(task.category)}</span>
        <span>${task.completed ? "Completed" : isOverdue(task) ? "Overdue" : "Pending"}</span>
      </div>
    </article>`;
}

function emptyState(title, description) {
  return `<div class="empty-state glass">
    <i class="fa-solid fa-clipboard-check"></i>
    <h3>${escapeHTML(title)}</h3>
    <p>${escapeHTML(description)}</p>
  </div>`;
}

/* =========================================
   DASHBOARD
========================================= */

function getStats(tasks = getUserTasks()) {
  const total = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const pending = total - completed;
  const overdue = tasks.filter(isOverdue).length;
  return {
    total, completed, pending, overdue,
    rate: total ? Math.round(completed / total * 100) : 0
  };
}

function renderDashboard() {
  const tasks = getUserTasks();
  const s = getStats(tasks);
  const recent = [...tasks].sort((a,b) =>
    new Date(b.createdAt) - new Date(a.createdAt)
  ).slice(0,5);

  const upcoming = tasks.filter(t => !t.completed && t.dueDate >= today())
    .sort((a,b) => a.dueDate.localeCompare(b.dueDate)).slice(0,5);

  $("pageContent").innerHTML = `
    <div class="welcome">
      <div>
        <h1>Welcome back, ${escapeHTML(currentUser.name.split(" ")[0])} 👋</h1>
        <p>Here's what's happening with your productivity today.</p>
        <div class="date"><i class="fa-regular fa-calendar"></i>
          ${new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}
        </div>
      </div>
      <button class="primary-btn" id="quickAdd"><i class="fa-solid fa-plus"></i> Add Task</button>
    </div>

    <div class="stats-grid">
      ${statCard("Total Tasks",s.total,"fa-list-check","purple","All your tasks")}
      ${statCard("Completed",s.completed,"fa-circle-check","green","Successfully finished")}
      ${statCard("Pending",s.pending,"fa-clock","blue","Waiting for completion")}
      ${statCard("Overdue",s.overdue,"fa-triangle-exclamation","orange","Past due date")}
    </div>

    <div class="dashboard-grid">
      <section class="panel glass">
        <div class="panel-heading"><div><h3>Productivity Overview</h3><p>Your task completion progress</p></div><span class="priority Low">${s.rate}% Done</span></div>
        <div class="chart-wrap"><canvas id="dashboardChart"></canvas></div>
      </section>
      <section class="panel glass">
        <div class="panel-heading"><div><h3>Upcoming Deadlines</h3><p>Don't miss your next tasks</p></div></div>
        <div class="task-list" id="upcomingList">
          ${upcoming.length ? upcoming.map(taskRow).join("") : emptyState("All caught up!","No upcoming deadlines.")}
        </div>
      </section>
    </div>

    <section class="panel glass">
      <div class="panel-heading">
        <div><h3>Recent Tasks</h3><p>Your latest activities</p></div>
        <button class="secondary-btn" id="viewAllTasks">View all</button>
      </div>
      <div class="task-list">
        ${recent.length ? recent.map(taskRow).join("") : emptyState("No tasks yet","Create your first task to get started.")}
      </div>
    </section>`;

  $("quickAdd").addEventListener("click", () => openTaskModal());
  $("viewAllTasks").addEventListener("click", () => navigate("tasks"));
  bindTaskActions();
  createChart("dashboardChart","doughnut",{
    labels:["Completed","Pending"],
    datasets:[{
      data:[s.completed,s.pending],
      backgroundColor:["#9875ff","#568bff"],
      borderWidth:0,
      hoverOffset:5
    }]
  },{cutout:"72%",plugins:{legend:{position:"bottom"}}});
}

function statCard(title, value, icon, color, note) {
  return `<div class="stat-card glass">
    <div class="stat-top"><span>${title}</span><span class="stat-icon ${color}"><i class="fa-solid ${icon}"></i></span></div>
    <div class="stat-number">${value}</div>
    <div class="stat-note">${note}</div>
  </div>`;
}

/* =========================================
   TASKS PAGE
========================================= */

function renderTasks() {
  const tasks = getUserTasks();
  let filtered = [...tasks];

  if (taskFilter === "Today") filtered = filtered.filter(t => t.dueDate === today());
  if (taskFilter === "Upcoming") filtered = filtered.filter(t => !t.completed && t.dueDate > today());
  if (taskFilter === "Completed") filtered = filtered.filter(t => t.completed);
  if (taskFilter === "Pending") filtered = filtered.filter(t => !t.completed);
  if (taskFilter === "Overdue") filtered = filtered.filter(isOverdue);

  const query = $("globalSearch").value.trim().toLowerCase();
  if (query) filtered = filtered.filter(t =>
    `${t.title} ${t.description} ${t.category}`.toLowerCase().includes(query)
  );

  if (sortMode === "date") filtered.sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  if (sortMode === "priority") {
    const rank = {High:0,Medium:1,Low:2};
    filtered.sort((a,b) => rank[a.priority]-rank[b.priority]);
  }
  if (sortMode === "newest") filtered.sort((a,b) => b.createdAt.localeCompare(a.createdAt));

  const filters = ["All Tasks","Today","Upcoming","Completed","Pending","Overdue"];

  $("pageContent").innerHTML = `
    <div class="welcome"><div><h1>My Tasks</h1><p>Keep your work organized and stay focused.</p></div>
    <button id="addTask" class="primary-btn"><i class="fa-solid fa-plus"></i> New Task</button></div>
    <div class="page-toolbar">
      <div class="toolbar-group">
        <select id="taskFilter" class="filter-select">
          ${filters.map(f => `<option ${f===taskFilter?"selected":""}>${f}</option>`).join("")}
        </select>
        <select id="taskSort" class="filter-select">
          <option value="date" ${sortMode==="date"?"selected":""}>Due date</option>
          <option value="priority" ${sortMode==="priority"?"selected":""}>Priority</option>
          <option value="newest" ${sortMode==="newest"?"selected":""}>Recently created</option>
        </select>
      </div>
      <span class="task-count">${filtered.length} tasks found</span>
    </div>
    <div class="task-grid" id="taskGrid">
      ${filtered.length ? filtered.map(taskCard).join("") : emptyState("No tasks found","Try another filter or create a new task.")}
    </div>`;

  $("addTask").addEventListener("click", () => openTaskModal());
  $("taskFilter").addEventListener("change", e => {
    taskFilter = e.target.value;
    renderTasks();
  });
  $("taskSort").addEventListener("change", e => {
    sortMode = e.target.value;
    renderTasks();
  });
  bindTaskActions();
}

/* =========================================
   CALENDAR
========================================= */

function renderCalendar() {
  const tasks = getUserTasks();
  const grouped = {};
  tasks.forEach(t => {
    if (!grouped[t.dueDate]) grouped[t.dueDate] = [];
    grouped[t.dueDate].push(t);
  });

  const dates = Object.keys(grouped).sort();
  const selected = $("calendarSelected")?.value || today();
  const selectedTasks = grouped[selected] || [];

  $("pageContent").innerHTML = `
    <div class="welcome"><div><h1>Calendar</h1><p>Explore your schedule by date.</p></div></div>
    <section class="panel glass">
      <div class="calendar-header">
        <div><h3>Tasks by Date</h3><p class="muted" style="margin-top:5px">Select a date to view its tasks.</p></div>
        <div class="calendar-date">
          <input type="date" id="calendarSelected" class="filter-select" value="${selected}">
          <button class="secondary-btn" id="calendarToday">Today</button>
        </div>
      </div>
      <div class="date-task-group">
        <h3>${formatDate(selected)} ${selected === today() ? "· TODAY" : ""}</h3>
        <div class="task-list">
          ${selectedTasks.length ? selectedTasks.map(taskRow).join("") : emptyState("No tasks for this date","Choose another date or create a task.")}
        </div>
      </div>
    </section>
    <section class="panel glass" style="margin-top:18px">
      <div class="panel-heading"><h3>All Scheduled Dates</h3><span class="task-count">${dates.length} dates</span></div>
      ${dates.length ? dates.map(date => `
        <div class="date-task-group">
          <h3>${formatDate(date)} ${date===today()?"· TODAY":""}</h3>
          <div class="task-list">${grouped[date].map(taskRow).join("")}</div>
        </div>`).join("") : emptyState("No scheduled tasks","Add a task to see it here.")}
    </section>`;

  $("calendarSelected").addEventListener("change", renderCalendar);
  $("calendarToday").addEventListener("click", renderCalendar);
  bindTaskActions();
}

/* =========================================
   CHARTS AND ANALYTICS
========================================= */

function createChart(id, type, data, options = {}) {
  const canvas = $(id);
  if (!canvas || typeof Chart === "undefined") return;
  charts[id] = new Chart(canvas, {
    type,
    data,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: getComputedStyle(document.body).getPropertyValue("--muted") } }
      },
      scales: type === "bar" || type === "line" ? {
        x: { ticks:{color:"#9295aa"}, grid:{color:"#9295aa18"} },
        y: { ticks:{color:"#9295aa"}, grid:{color:"#9295aa18"}, beginAtZero:true }
      } : undefined,
      ...options
    }
  });
}

function destroyCharts() {
  Object.values(charts).forEach(chart => chart.destroy());
  charts = {};
}

function renderAnalytics() {
  const tasks = getUserTasks();
  const s = getStats(tasks);
  const priorities = ["High","Medium","Low"];
  const priorityCounts = priorities.map(p => tasks.filter(t => t.priority === p).length);

  const weekLabels = [];
  const weekValues = [];
  for (let i=6;i>=0;i--) {
    const d = new Date();
    d.setDate(d.getDate()-i);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    weekLabels.push(d.toLocaleDateString("en-IN",{weekday:"short"}));
    weekValues.push(tasks.filter(t => t.completed && t.completedAt?.slice(0,10) === key).length);
  }

  $("pageContent").innerHTML = `
    <div class="welcome"><div><h1>Analytics</h1><p>Measure your progress and productivity.</p></div></div>
    <div class="stats-grid">
      ${statCard("Completion Rate",s.rate+"%","fa-chart-line","purple","Overall task completion")}
      ${statCard("Tasks Created",s.total,"fa-folder-plus","blue","Total tasks")}
      ${statCard("Completed",s.completed,"fa-check","green","Finished tasks")}
      ${statCard("Pending",s.pending,"fa-hourglass-half","orange","Remaining tasks")}
    </div>
    <div class="analytics-grid">
      <section class="panel glass">
        <div class="panel-heading"><h3>Weekly Productivity</h3></div>
        <div class="chart-wrap"><canvas id="weeklyChart"></canvas></div>
      </section>
      <section class="panel glass">
        <div class="panel-heading"><h3>Task Priority</h3></div>
        <div class="chart-wrap"><canvas id="priorityChart"></canvas></div>
      </section>
      <section class="panel glass wide">
        <div class="panel-heading"><h3>Completed vs Pending</h3></div>
        <div class="chart-wrap"><canvas id="completionChart"></canvas></div>
      </section>
    </div>`;

  createChart("weeklyChart","bar",{
    labels:weekLabels,
    datasets:[{label:"Completed tasks",data:weekValues,backgroundColor:"#9875ff",borderRadius:7}]
  });

  createChart("priorityChart","doughnut",{
    labels:priorities,
    datasets:[{data:priorityCounts,backgroundColor:["#ff647c","#f6c66b","#36d9a0"],borderWidth:0}]
  },{cutout:"65%"});

  createChart("completionChart","bar",{
    labels:["Completed","Pending","Overdue"],
    datasets:[{label:"Tasks",data:[s.completed,s.pending,s.overdue],backgroundColor:["#36d9a0","#568bff","#ff647c"],borderRadius:7}]
  },{indexAxis:"y"});
}

/* =========================================
   PROFILE
========================================= */

function renderProfile() {
  const user = getUsers().find(u => u.id === currentUser.id) || currentUser;
  currentUser = user;

  $("pageContent").innerHTML = `
    <div class="welcome"><div><h1>My Profile</h1><p>Manage your account details.</p></div></div>
    <div class="profile-grid">
      <section class="profile-card glass">
        <div class="profile-photo" id="profilePhoto">
          ${user.avatar ? `<img src="${user.avatar}" alt="Profile">` : escapeHTML(user.name[0].toUpperCase())}
        </div>
        <h3>${escapeHTML(user.name)}</h3>
        <p>${escapeHTML(user.email)}</p>
        <div class="avatar-upload">
          <label class="secondary-btn" for="avatarUpload"><i class="fa-solid fa-camera"></i> Change Photo</label>
          <input type="file" id="avatarUpload" accept="image/*" class="hidden">
        </div>
        <p style="margin-top:15px">Member since ${new Date(user.createdAt).toLocaleDateString("en-IN")}</p>
      </section>
      <section class="profile-form glass">
        <h3 style="margin-bottom:22px">Personal Information</h3>
        <form id="profileForm">
          <div class="form-group"><label>Full name</label><input id="profileName" value="${escapeHTML(user.name)}" required minlength="2"></div>
          <div class="form-group"><label>Email address</label><input value="${escapeHTML(user.email)}" disabled></div>
          <button class="primary-btn" type="submit"><i class="fa-solid fa-floppy-disk"></i> Save Changes</button>
        </form>
      </section>
    </div>`;

  $("profileForm").addEventListener("submit", e => {
    e.preventDefault();
    const name = $("profileName").value.trim();
    if (name.length < 2) return toast("Enter a valid name.", "error");

    const users = getUsers();
    const index = users.findIndex(u => u.id === currentUser.id);
    users[index].name = name;
    write(DB.users, users);
    currentUser = users[index];
    updateTopProfile();
    updateActivity();
    toast("Profile updated!");
    renderProfile();
  });

  $("avatarUpload").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Choose an image.", "error");
    if (file.size > 2 * 1024 * 1024) return toast("Image must be under 2 MB.", "error");

    const reader = new FileReader();
    reader.onload = () => {
      const users = getUsers();
      const index = users.findIndex(u => u.id === currentUser.id);
      users[index].avatar = reader.result;
      write(DB.users, users);
      currentUser = users[index];
      updateTopProfile();
      toast("Profile photo updated!");
      renderProfile();
    };
    reader.readAsDataURL(file);
  });
}

/* =========================================
   SETTINGS
========================================= */

function applyTheme(theme) {
  document.body.classList.toggle("light", theme === "light");
  $("themeBtn").innerHTML = theme === "light"
    ? '<i class="fa-solid fa-sun"></i>'
    : '<i class="fa-regular fa-moon"></i>';
  localStorage.setItem(DB.theme, theme);
}

function renderSettings() {
  const theme = localStorage.getItem(DB.theme) || "dark";
  $("pageContent").innerHTML = `
    <div class="welcome"><div><h1>Settings</h1><p>Personalize your workspace.</p></div></div>
    <section class="panel glass">
      <h3>Appearance</h3>
      <div class="settings-row">
        <div><h4>Light theme</h4><p>Switch between light and dark appearance.</p></div>
        <input type="checkbox" class="switch" id="lightTheme" ${theme==="light"?"checked":""}>
      </div>
      <div class="settings-row">
        <div><h4>Account</h4><p>Manage your profile and personal details.</p></div>
        <button class="secondary-btn" id="settingsProfile">Open Profile</button>
      </div>
      <div class="settings-row">
        <div><h4>Logout</h4><p>Sign out of your current session.</p></div>
        <button class="danger-btn" id="settingsLogout">Logout</button>
      </div>
      <div class="settings-row">
        <div><h4>Application</h4><p>TASDONEX productivity workspace.</p></div>
        <span class="priority Low">Version 1.0</span>
      </div>
    </section>`;

  $("lightTheme").addEventListener("change", e => {
    applyTheme(e.target.checked ? "light" : "dark");
  });
  $("settingsProfile").addEventListener("click", () => navigate("profile"));
  $("settingsLogout").addEventListener("click", logout);
}

/* =========================================
   ADMIN DASHBOARD
========================================= */

function renderAdmin() {
  if (currentUser.role !== "admin") return navigate("dashboard");

  const users = getUsers();
  const tasks = getTasks();
  const completed = tasks.filter(t => t.completed).length;
  const pending = tasks.length - completed;
  const active = users.filter(u =>
    Date.now() - new Date(u.lastActivity).getTime() < 7*86400000
  ).length;

  const recent = [...users].sort((a,b) =>
    new Date(b.createdAt)-new Date(a.createdAt)
  );

  $("pageContent").innerHTML = `
    <div class="welcome"><div><h1>Administrator Dashboard</h1><p>Manage registered accounts and monitor activity.</p></div>
    <span class="priority High"><i class="fa-solid fa-shield-halved"></i> ADMIN</span></div>

    <div class="admin-stats">
      ${statCard("Registered Users",users.length,"fa-users","purple","Total accounts")}
      ${statCard("Total Tasks",tasks.length,"fa-list-check","blue","Across all accounts")}
      ${statCard("Completed",completed,"fa-circle-check","green","Finished tasks")}
      ${statCard("Active Users",active,"fa-user-check","orange","Active in last 7 days")}
    </div>

    <section class="panel glass">
      <div class="panel-heading">
        <div><h3>User Management</h3><p>Registered TASDONEX accounts</p></div>
        <input id="adminSearch" class="filter-select" placeholder="Search users...">
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>User</th><th>Joined</th><th>Last Activity</th><th>Tasks</th><th>Actions</th></tr></thead>
          <tbody id="adminUserRows"></tbody>
        </table>
      </div>
    </section>

    <section class="admin-detail glass" id="adminUserDetail">
      <div class="empty-state"><i class="fa-solid fa-users"></i><h3>Select a user</h3><p>View an account's profile and tasks.</p></div>
    </section>`;

  renderAdminUsers();

  $("adminSearch").addEventListener("input", renderAdminUsers);
}

function renderAdminUsers() {
  const query = $("adminSearch")?.value.toLowerCase() || "";
  const users = getUsers().filter(u =>
    `${u.name} ${u.email}`.toLowerCase().includes(query)
  );

  $("adminUserRows").innerHTML = users.length ? users.map(user => {
    const count = getTasks().filter(t => t.userId === user.id).length;
    return `<tr>
      <td><div class="table-user"><span class="table-avatar">${escapeHTML(user.name[0].toUpperCase())}</span><div><strong>${escapeHTML(user.name)}</strong><p class="muted">${escapeHTML(user.email)}</p></div></div></td>
      <td>${new Date(user.createdAt).toLocaleDateString("en-IN")}</td>
      <td>${user.lastActivity ? new Date(user.lastActivity).toLocaleDateString("en-IN") : "Never"}</td>
      <td>${count}</td>
      <td><div class="task-actions">
        <button data-admin-view="${user.id}" title="Inspect"><i class="fa-solid fa-eye"></i></button>
        <button data-admin-delete="${user.id}" title="Delete user"><i class="fa-solid fa-trash"></i></button>
      </div></td>
    </tr>`;
  }).join("") : `<tr><td colspan="5">No users found.</td></tr>`;

  document.querySelectorAll("[data-admin-view]").forEach(btn => {
    btn.addEventListener("click", () => inspectUser(btn.dataset.adminView));
  });

  document.querySelectorAll("[data-admin-delete]").forEach(btn => {
    btn.addEventListener("click", () => deleteUser(btn.dataset.adminDelete));
  });
}

function inspectUser(id) {
  const user = getUsers().find(u => u.id === id);
  if (!user) return;
  selectedAdminUser = id;
  const tasks = getTasks().filter(t => t.userId === id);
  const stats = getStats(tasks);

  $("adminUserDetail").innerHTML = `
    <div class="panel-heading">
      <div><h3>${escapeHTML(user.name)}'s Account</h3><p>${escapeHTML(user.email)}</p></div>
      <button class="secondary-btn" id="closeUserDetail">Close</button>
    </div>
    <div class="stats-grid">
      ${statCard("Total",stats.total,"fa-list","purple","Tasks")}
      ${statCard("Completed",stats.completed,"fa-check","green","Tasks finished")}
      ${statCard("Pending",stats.pending,"fa-clock","blue","Remaining")}
      ${statCard("Completion",stats.rate+"%","fa-chart-pie","orange","Completion rate")}
    </div>
    <div class="panel-heading"><h3>User Tasks</h3></div>
    <div class="task-list">
      ${tasks.length ? tasks.map(t => `
        <div class="task-row">
          <div class="task-info"><h4>${escapeHTML(t.title)}</h4>
          <p>${formatDate(t.dueDate)} · ${escapeHTML(t.category)}</p></div>
          <span class="priority ${t.priority}">${t.priority}</span>
          <span class="task-count">${t.completed?"Completed":"Pending"}</span>
        </div>`).join("") : emptyState("No tasks","This user has not created tasks yet.")}
    </div>`;

  $("closeUserDetail").addEventListener("click", () => {
    selectedAdminUser = null;
    $("adminUserDetail").innerHTML = `<div class="empty-state"><h3>Select a user</h3></div>`;
  });
}

function deleteUser(id) {
  const user = getUsers().find(u => u.id === id);
  if (!user) return;

  showConfirm(
    "Delete user account?",
    `Delete ${user.name} and all their tasks? This cannot be undone.`,
    () => {
      write(DB.users, getUsers().filter(u => u.id !== id));
      write(DB.tasks, getTasks().filter(t => t.userId !== id));
      if (selectedAdminUser === id) selectedAdminUser = null;
      toast("User and associated tasks deleted.");
      renderAdmin();
    }
  );
}

/* =========================================
   SEARCH / NOTIFICATIONS / THEME
========================================= */

$("globalSearch").addEventListener("input", () => {
  if (activePage === "tasks") renderTasks();
  else if (activePage === "calendar") renderCalendar();
  else navigate("tasks");
});

$("notificationBtn").addEventListener("click", () => {
  if (currentUser.role === "admin") {
    const users = getUsers();
    toast(`${users.length} registered users. ${getTasks().length} total tasks.`);
  } else {
    const overdue = getUserTasks().filter(isOverdue).length;
    const upcoming = getUserTasks().filter(t =>
      !t.completed && t.dueDate === today()
    ).length;
    toast(`${overdue} overdue tasks · ${upcoming} due today.`);
  }
});

$("themeBtn").addEventListener("click", () => {
  const next = document.body.classList.contains("light") ? "dark" : "light";
  applyTheme(next);
});

$("topUserName").addEventListener("click", () => navigate("profile"));

/* =========================================
   INITIALIZATION
========================================= */

function initialize() {
  applyTheme(localStorage.getItem(DB.theme) || "dark");

  const session = read(DB.session, null);
  if (session) {
    if (session.role === "admin" && session.id === "tasdonex-admin") {
      currentUser = {
        id: "tasdonex-admin",
        name: "Administrator",
        email: ADMIN.email,
        role: "admin"
      };
      startApp();
    } else {
      currentUser = getUsers().find(u => u.id === session.id) || null;
      if (currentUser) startApp();
      else {
        localStorage.removeItem(DB.session);
        showAuth();
      }
    }
  } else {
    showAuth();
  }

  setTimeout(() => {
    $("loader").style.opacity = "0";
    setTimeout(() => $("loader").classList.add("hidden"), 500);
  }, 700);
}

function showAuth() {
  $("app").classList.add("hidden");
  $("authScreen").classList.remove("hidden");
}

initialize();
