const SUPABASE_URL = "https://kzqpjzfoyetirfcklhnc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_4v0gTxOQtsxGhszrxqDYxg_6rTMgyUY";

const $ = (id) => document.getElementById(id);
let supabaseClient;
let currentUser = null;

function showMessage(text, type = "") {
  $("memberMessage").textContent = text;
  $("memberMessage").style.color = type === "error" ? "red" : "green";
}

function updateAuthStatus() {
  $("authStatus").textContent = currentUser
    ? `Вы авторизованы: ${currentUser.email || "через OAuth"}`
    : "Вы не авторизованы";
  $("signOutBtn").hidden = !currentUser;
  $("addMemberBtn").disabled = !currentUser;
}

async function init() {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) showMessage(error.message, "error");
  currentUser = data.session?.user || null;
  updateAuthStatus();
  await loadMembers();

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    updateAuthStatus();
    loadMembers();
  });
}

async function signInWithProvider(provider) {
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin + window.location.pathname }
  });
  if (error) showMessage(error.message, "error");
}
$("githubBtn").addEventListener("click", () => signInWithProvider("github"));
$("googleBtn").addEventListener("click", () => signInWithProvider("google"));

$("signOutBtn").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) showMessage(error.message, "error");
});

$("memberForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) {
    showMessage("Сначала войдите через GitHub или Google.", "error");
    return;
  }
  const username = $("memberUsername").value.trim();
  const password = $("memberPassword").value;
  if (!username || !password) {
    showMessage("Заполните Username и Password.", "error");
    return;
  }

  $("addMemberBtn").disabled = true;
  const { error } = await supabaseClient.from("taskflow_members").insert({
    owner_id: currentUser.id,
    username
  });
  $("addMemberBtn").disabled = false;

  if (error) {
    showMessage(error.message, "error");
    return;
  }
  $("memberUsername").value = "";
  $("memberPassword").value = "";
  showMessage("Пользователь добавлен. Пароль не сохраняется.");
  await loadMembers();
});

$("refreshMembersBtn").addEventListener("click", loadMembers);

async function loadMembers() {
  const { data, error } = await supabaseClient
    .from("taskflow_members")
    .select("id, username, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    showMessage(error.message, "error");
    return;
  }

  const rows = $("memberRows");
  rows.innerHTML = "";
  for (const member of data) {
    const row = document.createElement("tr");
    const usernameCell = document.createElement("td");
    usernameCell.textContent = member.username;
    const passwordCell = document.createElement("td");
    passwordCell.textContent = "не скажу";
    const idCell = document.createElement("td");
    idCell.textContent = member.id;
    row.append(usernameCell, passwordCell, idCell);
    rows.appendChild(row);
  }
  $("memberCount").textContent = `Пользователей: ${data.length}`;
}

init();
