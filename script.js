const SUPABASE_URL = "https://kzqpjzfoyetirfcklhnc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_4v0gTxOQtsxGhszrxqDYxg_6rTMgyUY";

const $ = (id) => document.getElementById(id);
const authView = $("authView");
const appView = $("appView");
const authMessage = $("authMessage");
const memberMessage = $("memberMessage");
const taskMessage = $("taskMessage");
const memberRows = $("memberRows");
const taskList = $("taskList");
let supabaseClient;
let currentUser;

function message(el, text, type = "") {
  el.textContent = text;
  el.className = `message ${type}`;
}
function busy(button, value) { button.disabled = value; }
function showAuth() { authView.hidden = false; appView.hidden = true; }
function showApp(user) {
  currentUser = user;
  authView.hidden = true;
  appView.hidden = false;
  $("userEmail").textContent = user.email || "Вы вошли через OAuth";
  loadMembers();
  loadTasks();
}

async function init() {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) message(authMessage, error.message, "error");
  if (data.session?.user) showApp(data.session.user); else showAuth();

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if (session?.user) showApp(session.user);
    else {
      currentUser = null;
      memberRows.innerHTML = "";
      taskList.innerHTML = "";
      showAuth();
    }
  });
}

$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("signInBtn");
  busy(button, true);
  const { error } = await supabaseClient.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value
  });
  busy(button, false);
  if (error) message(authMessage, error.message, "error");
});

$("signUpBtn").addEventListener("click", async () => {
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!email || password.length < 6) {
    message(authMessage, "Укажите почту и пароль длиной не менее 6 символов.", "error");
    return;
  }
  const button = $("signUpBtn");
  busy(button, true);
  const { data, error } = await supabaseClient.auth.signUp({ email, password });
  busy(button, false);
  if (error) message(authMessage, error.message, "error");
  else if (data.session) message(authMessage, "Регистрация прошла успешно.", "success");
  else message(authMessage, "Проверьте почту и подтвердите регистрацию.", "success");
});

async function signInWithProvider(provider) {
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
  if (error) message(authMessage, error.message, "error");
}
$("googleBtn").addEventListener("click", () => signInWithProvider("google"));
$("githubBtn").addEventListener("click", () => signInWithProvider("github"));

$("signOutBtn").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) message(taskMessage, error.message, "error");
});

// Сохраняется только Username. Введённый пароль намеренно не записывается.
$("memberForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  const username = $("memberUsername").value.trim();
  const password = $("memberPassword").value;
  if (!username || !password) {
    message(memberMessage, "Заполни Username и Password.", "error");
    return;
  }
  const button = $("addMemberBtn");
  busy(button, true);
  const { error } = await supabaseClient.from("taskflow_members").insert({
    owner_id: currentUser.id,
    username
  });
  busy(button, false);
  if (error) {
    message(memberMessage, error.message, "error");
    return;
  }
  $("memberUsername").value = "";
  $("memberPassword").value = "";
  message(memberMessage, "Пользователь добавлен. Пароль не сохранялся.", "success");
  await loadMembers();
});

$("refreshMembersBtn").addEventListener("click", loadMembers);

async function loadMembers() {
  if (!currentUser) return;
  message(memberMessage, "Загрузка списка...");
  const { data, error } = await supabaseClient
    .from("taskflow_members")
    .select("id, username, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    message(memberMessage, error.message, "error");
    return;
  }
  memberRows.innerHTML = "";
  data.forEach((member) => {
    const row = document.createElement("tr");
    const username = document.createElement("td");
    username.textContent = member.username;
    const password = document.createElement("td");
    password.textContent = "••••••••";
    const id = document.createElement("td");
    id.textContent = member.id;
    const actions = document.createElement("td");
    const del = document.createElement("button");
    del.type = "button";
    del.className = "delete-btn";
    del.textContent = "Удалить";
    del.addEventListener("click", () => deleteMember(member.id));
    actions.appendChild(del);
    row.append(username, password, id, actions);
    memberRows.appendChild(row);
  });
  $("memberCount").textContent = `Пользователей: ${data.length}`;
  message(memberMessage, `Список обновлён. Пользователей: ${data.length}.`, "success");
}

async function deleteMember(id) {
  const { error } = await supabaseClient.from("taskflow_members").delete().eq("id", id);
  if (error) message(memberMessage, error.message, "error");
  else {
    message(memberMessage, "Пользователь удалён.", "success");
    await loadMembers();
  }
}

$("taskForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  const title = $("taskTitle").value.trim();
  if (!title) return;
  const { error } = await supabaseClient.from("tasks").insert({
    user_id: currentUser.id, title, is_done: false
  });
  if (error) message(taskMessage, error.message, "error");
  else {
    $("taskTitle").value = "";
    message(taskMessage, "Задача сохранена.", "success");
    await loadTasks();
  }
});
$("refreshTasksBtn").addEventListener("click", loadTasks);

async function loadTasks() {
  if (!currentUser) return;
  const { data, error } = await supabaseClient
    .from("tasks").select("id, title, is_done, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    message(taskMessage, error.message, "error");
    return;
  }
  taskList.innerHTML = "";
  if (!data.length) {
    const empty = document.createElement("li");
    empty.textContent = "Пока нет задач.";
    taskList.appendChild(empty);
  }
  data.forEach((task) => {
    const item = document.createElement("li");
    item.className = `task-item${task.is_done ? " done" : ""}`;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.is_done;
    checkbox.addEventListener("change", async () => {
      const { error } = await supabaseClient.from("tasks")
        .update({ is_done: checkbox.checked }).eq("id", task.id);
      if (error) message(taskMessage, error.message, "error");
      else loadTasks();
    });
    const titleEl = document.createElement("span");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "delete-btn";
    del.textContent = "Удалить";
    del.addEventListener("click", async () => {
      const { error } = await supabaseClient.from("tasks").delete().eq("id", task.id);
      if (error) message(taskMessage, error.message, "error");
      else loadTasks();
    });
    item.append(checkbox, titleEl, del);
    taskList.appendChild(item);
  });
  message(taskMessage, `Загружено задач: ${data.length}.`, "success");
}

init();
