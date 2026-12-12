// 1. Создайте проект на https://supabase.com
// 2. Вставьте Project URL и anon/public key из Project Settings → API.
// anon/public key можно использовать в браузере при включённом RLS.
// Никогда не вставляйте сюда service_role key.
const SUPABASE_URL = "https://kzqpjzfoyetirfcklhnc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_4v0gTxOQtsxGhszrxqDYxg_6rTMgyUY";

const hasConfig = !SUPABASE_URL.startsWith("ВСТАВЬТЕ_") &&
                  !SUPABASE_ANON_KEY.startsWith("ВСТАВЬТЕ_");

const authView = document.getElementById("authView");
const appView = document.getElementById("appView");
const authForm = document.getElementById("authForm");
const authMessage = document.getElementById("authMessage");
const taskMessage = document.getElementById("taskMessage");
const taskList = document.getElementById("taskList");
const userEmail = document.getElementById("userEmail");
const adminToggleBtn = document.getElementById("adminToggleBtn");
const adminPanel = document.getElementById("adminPanel");
const adminUsers = document.getElementById("adminUsers");
const adminMessage = document.getElementById("adminMessage");

let supabaseClient = null;
let currentUser = null;
// Временное значение только в памяти вкладки; не сохраняется в localStorage или Supabase.
let currentSessionPassword = null;

function showMessage(element, message, type = "") {
  element.textContent = message;
  element.className = `message ${type}`;
}

function updateOwnPasswordDisplay() {
  const button = document.getElementById("toggleOwnPasswordBtn");
  const value = document.getElementById("ownPasswordValue");
  const note = document.getElementById("ownPasswordNote");
  if (!button || !value || !note) return;

  const available = Boolean(currentSessionPassword);
  button.disabled = !available;
  button.textContent = "Показать мой пароль";
  value.hidden = true;
  value.textContent = "";
  note.hidden = available;
}

document.getElementById("toggleOwnPasswordBtn").addEventListener("click", () => {
  const value = document.getElementById("ownPasswordValue");
  const button = document.getElementById("toggleOwnPasswordBtn");
  if (!currentSessionPassword) return;
  const shouldShow = value.hidden;
  value.textContent = shouldShow ? `Ваш пароль: ${currentSessionPassword}` : "";
  value.hidden = !shouldShow;
  button.textContent = shouldShow ? "Скрыть пароль" : "Показать мой пароль";
});

function setBusy(button, busy) {
  button.disabled = busy;
}

function showAuth() {
  authView.hidden = false;
  appView.hidden = true;
}

function showApp(user) {
  currentUser = user;
  authView.hidden = true;
  appView.hidden = false;
  userEmail.textContent = user.email || "Вы вошли в аккаунт";
  updateOwnPasswordDisplay();
  adminPanel.hidden = true;
  adminToggleBtn.hidden = true;
  loadTasks();
  checkAdminAccess();
}

async function init() {
  if (!hasConfig) {
    showMessage(authMessage, "Сначала укажите SUPABASE_URL и SUPABASE_ANON_KEY в файле script.js.", "error");
    return;
  }

  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data: { session }, error } = await supabaseClient.auth.getSession();
  if (error) showMessage(authMessage, error.message, "error");
  if (session?.user) showApp(session.user);
  else showAuth();

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if (session?.user) showApp(session.user);
    else {
      currentUser = null;
      currentSessionPassword = null;
      updateOwnPasswordDisplay();
      taskList.innerHTML = "";
      adminPanel.hidden = true;
      adminToggleBtn.hidden = true;
      showAuth();
    }
  });
}

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient) return;
  const button = document.getElementById("signInBtn");
  setBusy(button, true);
  showMessage(authMessage, "");
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  setBusy(button, false);
  if (error) {
    currentSessionPassword = null;
    updateOwnPasswordDisplay();
    showMessage(authMessage, error.message, "error");
  } else {
    // Только пароль текущего пользователя, введённый в этой вкладке.
    currentSessionPassword = password;
    updateOwnPasswordDisplay();
    document.getElementById("password").value = "";
  }
});

document.getElementById("signUpBtn").addEventListener("click", async () => {
  if (!supabaseClient) return;
  const button = document.getElementById("signUpBtn");
  setBusy(button, true);
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  if (!email || password.length < 6) {
    showMessage(authMessage, "Укажите почту и пароль длиной не менее 6 символов.", "error");
    setBusy(button, false);
    return;
  }
  const { data, error } = await supabaseClient.auth.signUp({ email, password });
  setBusy(button, false);
  if (error) showMessage(authMessage, error.message, "error");
  else if (data.session) showMessage(authMessage, "Регистрация прошла успешно.", "success");
  else showMessage(authMessage, "Проверьте почту и подтвердите регистрацию.", "success");
});

async function signInWithProvider(provider) {
  if (!supabaseClient) return;
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin }
  });
  if (error) showMessage(authMessage, error.message, "error");
}

document.getElementById("googleBtn").addEventListener("click", () => signInWithProvider("google"));
document.getElementById("githubBtn").addEventListener("click", () => signInWithProvider("github"));

document.getElementById("signOutBtn").addEventListener("click", async () => {
  if (!supabaseClient) return;
  const { error } = await supabaseClient.auth.signOut();
  if (error) showMessage(taskMessage, error.message, "error");
});

document.getElementById("taskForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabaseClient || !currentUser) return;
  const input = document.getElementById("taskTitle");
  const title = input.value.trim();
  if (!title) return;
  const { error } = await supabaseClient.from("tasks").insert({
    user_id: currentUser.id,
    title,
    is_done: false
  });
  if (error) showMessage(taskMessage, error.message, "error");
  else {
    input.value = "";
    showMessage(taskMessage, "Задача сохранена в Supabase.", "success");
    await loadTasks();
  }
});

document.getElementById("refreshBtn").addEventListener("click", loadTasks);

async function loadTasks() {
  if (!supabaseClient || !currentUser) return;
  showMessage(taskMessage, "Загрузка...");
  const { data, error } = await supabaseClient
    .from("tasks")
    .select("id, title, is_done, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    showMessage(taskMessage, error.message, "error");
    return;
  }

  taskList.innerHTML = "";
  if (!data.length) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "Пока нет задач. Добавьте первую!";
    taskList.appendChild(empty);
  } else {
    data.forEach((task) => {
      const item = document.createElement("li");
      item.className = `task-item${task.is_done ? " done" : ""}`;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = task.is_done;
      checkbox.setAttribute("aria-label", "Отметить задачу выполненной");
      checkbox.addEventListener("change", () => updateTask(task.id, { is_done: checkbox.checked }));

      const title = document.createElement("span");
      title.className = "task-title";
      title.textContent = task.title;

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "delete-btn";
      deleteButton.textContent = "Удалить";
      deleteButton.addEventListener("click", () => deleteTask(task.id));

      item.append(checkbox, title, deleteButton);
      taskList.appendChild(item);
    });
  }
  showMessage(taskMessage, `Загружено задач: ${data.length}.`, "success");
}

async function updateTask(id, changes) {
  const { error } = await supabaseClient.from("tasks").update(changes).eq("id", id);
  if (error) showMessage(taskMessage, error.message, "error");
  else await loadTasks();
}

async function deleteTask(id) {
  const { error } = await supabaseClient.from("tasks").delete().eq("id", id);
  if (error) showMessage(taskMessage, error.message, "error");
  else {
    showMessage(taskMessage, "Задача удалена.", "success");
    await loadTasks();
  }
}


async function checkAdminAccess() {
  if (!supabaseClient || !currentUser) return;
  const { data, error } = await supabaseClient.rpc("get_admin_dashboard");
  if (!error && data && Array.isArray(data.users)) {
    adminToggleBtn.hidden = false;
    showMessage(adminMessage, `Доступ подтверждён. Пользователей: ${data.users.length}.`, "success");
    renderAdminUsers(data.users);
  }
}

adminToggleBtn.addEventListener("click", async () => {
  adminPanel.hidden = !adminPanel.hidden;
  if (!adminPanel.hidden) await loadAdminUsers();
});

document.getElementById("adminRefreshBtn").addEventListener("click", loadAdminUsers);

async function loadAdminUsers() {
  if (!supabaseClient || !currentUser) return;
  showMessage(adminMessage, "Загрузка пользователей...");
  const { data, error } = await supabaseClient.rpc("get_admin_dashboard");
  if (error) {
    showMessage(adminMessage, "Нет доступа или не настроена админ-панель.", "error");
    return;
  }
  renderAdminUsers(data?.users || []);
  showMessage(adminMessage, `Пользователей: ${(data?.users || []).length}.`, "success");
}

function renderAdminUsers(users) {
  adminUsers.innerHTML = "";
  if (!users.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Пользователей пока нет.";
    adminUsers.appendChild(empty);
    return;
  }

  users.forEach((user) => {
    const card = document.createElement("article");
    card.className = "admin-user-card";
    const heading = document.createElement("h3");
    heading.textContent = user.email || "Без email";
    const id = document.createElement("p");
    id.className = "admin-meta";
    id.textContent = `ID: ${user.id}`;
    const created = document.createElement("p");
    created.className = "admin-meta";
    created.textContent = `Регистрация: ${user.created_at ? new Date(user.created_at).toLocaleString("ru-RU") : "неизвестно"}`;
    const count = document.createElement("p");
    count.className = "admin-meta";
    count.textContent = `Задач: ${(user.tasks || []).length}`;
    const taskListElement = document.createElement("ul");
    taskListElement.className = "admin-task-list";
    (user.tasks || []).forEach((task) => {
      const li = document.createElement("li");
      li.textContent = `${task.is_done ? "✓" : "○"} ${task.title}`;
      taskListElement.appendChild(li);
    });
    if (!(user.tasks || []).length) {
      const li = document.createElement("li");
      li.textContent = "Задач пока нет";
      taskListElement.appendChild(li);
    }
    card.append(heading, id, created, count, taskListElement);
    adminUsers.appendChild(card);
  });
}

init();
