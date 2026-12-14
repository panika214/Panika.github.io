const SUPABASE_URL = "https://kzqpjzfoyetirfcklhnc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_4v0gTxOQtsxGhszrxqDYxg_6rTMgyUY";
const $ = (id) => document.getElementById(id);
let db;
let currentUser = null;

function say(id, text, error = false) {
  $(id).textContent = text;
  $(id).style.color = error ? "crimson" : "green";
}

function updateAuth() {
  $("authStatus").textContent = currentUser
    ? `Вы авторизованы: ${currentUser.email || "через OAuth"}`
    : "Вы не авторизованы — добавлять записи можно и без входа";
  $("signOutBtn").hidden = !currentUser;
}

async function loadMembers() {
  say("memberMessage", "Загружаю список...");
  const { data, error } = await db.from("taskflow_members")
    .select("id, username").order("id", { ascending: true });

  if (error) {
    say("memberMessage", "Ошибка загрузки: " + error.message, true);
    return;
  }

  const tbody = $("memberRows");
  tbody.replaceChildren();
  for (const member of data) {
    const row = document.createElement("tr");
    for (const value of [member.username, "не скажу", String(member.id)]) {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    }
    tbody.appendChild(row);
  }
  $("memberCount").textContent = `Пользователей: ${data.length}`;
  say("memberMessage", "Список обновлён.");
}

async function addMember(event) {
  event.preventDefault();
  const username = $("memberUsername").value.trim();
  const typedPassword = $("memberPassword").value;

  if (!username || !typedPassword) {
    say("memberMessage", "Заполни Username и Password.", true);
    return;
  }

  const button = $("addMemberBtn");
  button.disabled = true;
  say("memberMessage", "Добавляю пользователя...");

  // Пароль не сохраняется. Без входа запись будет анонимной.
  const row = { username, owner_id: currentUser ? currentUser.id : null };
  const { error } = await db.from("taskflow_members").insert(row);
  button.disabled = false;

  if (error) {
    say("memberMessage", "Не удалось добавить: " + error.message, true);
    return;
  }

  $("memberUsername").value = "";
  $("memberPassword").value = "";
  say("memberMessage", "Пользователь добавлен!");
  await loadMembers();
}

async function login(provider) {
  const { error } = await db.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
  if (error) say("authMessage", error.message, true);
}

async function init() {
  if (!window.supabase) {
    say("authMessage", "Не загрузилась библиотека Supabase. Обнови страницу.", true);
    return;
  }
  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  $("addMemberBtn").disabled = false;
  $("githubBtn").addEventListener("click", () => login("github"));
  $("googleBtn").addEventListener("click", () => login("google"));
  $("signOutBtn").addEventListener("click", async () => {
    const { error } = await db.auth.signOut();
    if (error) say("authMessage", error.message, true);
  });
  $("memberForm").addEventListener("submit", addMember);
  $("refreshMembersBtn").addEventListener("click", loadMembers);

  const { data, error } = await db.auth.getSession();
  if (error) say("authMessage", error.message, true);
  currentUser = data.session?.user || null;
  updateAuth();
  await loadMembers();

  db.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    updateAuth();
  });
}
init();
