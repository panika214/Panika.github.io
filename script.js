// Используется только publishable/anon key. Никогда не размещайте service_role key в браузере.
const SUPABASE_URL = "https://kzqpjzfoyetirfcklhnc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_4v0gTxOQtsxGhszrxqDYxg_6rTMgyUY";

const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const authStatus = document.getElementById("authStatus");
const signOutBtn = document.getElementById("signOutBtn");
const memberRows = document.getElementById("memberRows");
const memberCount = document.getElementById("memberCount");
const formMessage = document.getElementById("formMessage");

function setStatus(session) {
  const user = session?.user;
  authStatus.textContent = user ? `Вы авторизованы: ${user.email || user.id}` : "Вы не авторизованы";
  signOutBtn.hidden = !user;
}

async function refreshMembers() {
  memberRows.innerHTML = '<tr><td colspan="3">Загрузка...</td></tr>';
  const { data, error } = await client.from("taskflow_members").select("id, username").order("id", { ascending: true });
  if (error) {
    memberRows.innerHTML = `<tr><td colspan="3">Не удалось загрузить список. Выполните SQL из файла setup_members.sql.</td></tr>`;
    memberCount.textContent = "—";
    return;
  }
  memberRows.innerHTML = "";
  if (!data.length) memberRows.innerHTML = '<tr><td colspan="3">Пользователей пока нет</td></tr>';
  for (const member of data) {
    const row = document.createElement("tr");
    for (const value of [member.username, "не скажу", member.id]) {
      const cell = document.createElement("td");
      cell.textContent = String(value);
      row.appendChild(cell);
    }
    memberRows.appendChild(row);
  }
  memberCount.textContent = String(data.length);
}

async function oauth(provider) {
  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${location.origin}${location.pathname}` }
  });
  if (error) authStatus.textContent = error.message;
}

document.getElementById("githubBtn").addEventListener("click", () => oauth("github"));
document.getElementById("googleBtn").addEventListener("click", () => oauth("google"));
signOutBtn.addEventListener("click", async () => {
  const { error } = await client.auth.signOut();
  if (error) authStatus.textContent = error.message;
});
document.getElementById("refreshBtn").addEventListener("click", refreshMembers);

document.getElementById("memberForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  formMessage.textContent = "";
  const { data: { session } } = await client.auth.getSession();
  if (!session?.user) {
    formMessage.textContent = "Сначала войдите через GitHub или Google.";
    return;
  }
  const username = document.getElementById("username").value.trim();
  const passwordInput = document.getElementById("password");
  if (!username) return;
  // Поле пароля присутствует как на образце, но значение не сохраняется и не отправляется.
  const { error } = await client.from("taskflow_members").insert({ username, owner_id: session.user.id });
  passwordInput.value = "";
  if (error) {
    formMessage.textContent = error.message;
    return;
  }
  document.getElementById("username").value = "";
  formMessage.textContent = "Пользователь добавлен. Пароль не сохранялся.";
  await refreshMembers();
});

client.auth.getSession().then(({ data, error }) => {
  if (error) authStatus.textContent = error.message;
  setStatus(data?.session);
});
client.auth.onAuthStateChange((_event, session) => setStatus(session));
refreshMembers();
