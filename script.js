// TaskFlow: Supabase client configuration
const SUPABASE_URL = "https://kzqpjzfoyetirfcklhnc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_4v0gTxOQtsxGhszrxqDYxg_6rTMgyUY";

const $ = (id) => document.getElementById(id);
let supabaseClient;
let currentUser = null;

function setMessage(id, text, isError = false) {
  const element = $(id);
  element.textContent = text;
  element.style.color = isError ? "crimson" : "green";
}

function renderAuth() {
  $("authStatus").textContent = currentUser
    ? `Вы авторизованы: ${currentUser.email || "через OAuth"}`
    : "Вы не авторизованы";
  $("signOutBtn").hidden = !currentUser;
  $("addMemberBtn").disabled = !currentUser;
}

async function refreshMembers() {
  const { data, error } = await supabaseClient
    .from("taskflow_members")
    .select("id, username")
    .order("id", { ascending: true });

  if (error) {
    setMessage("memberMessage", `Ошибка загрузки: ${error.message}`, true);
    return;
  }

  const tbody = $("memberRows");
  tbody.replaceChildren();

  for (const member of data) {
    const row = document.createElement("tr");

    const usernameCell = document.createElement("td");
    usernameCell.textContent = member.username;

    const passwordCell = document.createElement("td");
    passwordCell.textContent = "не скажу";

    const idCell = document.createElement("td");
    idCell.textContent = String(member.id);

    row.append(usernameCell, passwordCell, idCell);
    tbody.appendChild(row);
  }

  $("memberCount").textContent = `Пользователей: ${data.length}`;
  setMessage("memberMessage", "Список обновлён.");
}

async function addMember(event) {
  event.preventDefault();

  if (!currentUser) {
    setMessage("memberMessage", "Сначала войдите через GitHub или Google.", true);
    return;
  }

  const username = $("memberUsername").value.trim();
  const typedPassword = $("memberPassword").value;

  if (!username || !typedPassword) {
    setMessage("memberMessage", "Заполните Username и Password.", true);
    return;
  }

  // Пароль намеренно не отправляется в Supabase и не сохраняется.
  const button = $("addMemberBtn");
  button.disabled = true;

  const { error } = await supabaseClient
    .from("taskflow_members")
    .insert({ owner_id: currentUser.id, username });

  button.disabled = false;

  if (error) {
    setMessage("memberMessage", `Не удалось добавить: ${error.message}`, true);
    return;
  }

  $("memberUsername").value = "";
  $("memberPassword").value = "";
  setMessage("memberMessage", "Пользователь добавлен. Пароль не сохранялся.");
  await refreshMembers();
}

async function signIn(provider) {
  const redirectTo = window.location.origin + window.location.pathname;
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider,
    options: { redirectTo }
  });
  if (error) setMessage("authMessage", error.message, true);
}

async function init() {
  if (!window.supabase) {
    setMessage("authMessage", "Не загрузилась библиотека Supabase. Обновите страницу.", true);
    return;
  }

  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  $("githubBtn").addEventListener("click", () => signIn("github"));
  $("googleBtn").addEventListener("click", () => signIn("google"));
  $("signOutBtn").addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();
    if (error) setMessage("authMessage", error.message, true);
  });
  $("memberForm").addEventListener("submit", addMember);
  $("refreshMembersBtn").addEventListener("click", refreshMembers);

  const { data, error } = await supabaseClient.auth.getSession();
  if (error) setMessage("authMessage", error.message, true);
  currentUser = data.session?.user || null;
  renderAuth();
  await refreshMembers();

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    renderAuth();
  });
}

init();
