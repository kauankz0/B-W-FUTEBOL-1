// Se seu backend estiver em outra URL, altere esta linha.
const API_URL = "http://localhost:3000";

const authPage = document.getElementById("authPage");
const appPage = document.getElementById("appPage");
const loginPanel = document.getElementById("loginPanel");
const registerPanel = document.getElementById("registerPanel");
const authMessage = document.getElementById("authMessage");
const transactionMessage = document.getElementById("transactionMessage");

let token = localStorage.getItem("financeiro_token");
let currentUser = null;

const money = value => Number(value || 0).toLocaleString("pt-BR", {
  style: "currency", currency: "BRL"
});

function showMessage(element, message, success = false) {
  element.textContent = message;
  element.className = success ? "message success" : "message";
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.erro || "Não foi possível completar a solicitação.");
  return data;
}

function showLogin() {
  loginPanel.classList.remove("hidden");
  registerPanel.classList.add("hidden");
  showMessage(authMessage, "");
}

document.getElementById("showRegister").addEventListener("click", () => {
  loginPanel.classList.add("hidden");
  registerPanel.classList.remove("hidden");
  showMessage(authMessage, "");
});
document.getElementById("showLogin").addEventListener("click", showLogin);

document.getElementById("registerForm").addEventListener("submit", async event => {
  event.preventDefault();
  const body = {
    nome: document.getElementById("registerName").value.trim(),
    email: document.getElementById("registerEmail").value.trim(),
    senha: document.getElementById("registerPassword").value
  };
  try {
    await api("/api/auth/register", { method: "POST", body: JSON.stringify(body) });
    showLogin();
    document.getElementById("loginEmail").value = body.email;
    document.getElementById("loginPassword").value = body.senha;
    showMessage(authMessage, "Cadastro realizado! Agora entre na sua conta.", true);
  } catch (error) {
    showMessage(authMessage, error.message);
  }
});

document.getElementById("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const body = {
    email: document.getElementById("loginEmail").value.trim(),
    senha: document.getElementById("loginPassword").value
  };
  try {
    const data = await api("/api/auth/login", { method: "POST", body: JSON.stringify(body) });
    token = data.token;
    localStorage.setItem("financeiro_token", token);
    currentUser = data.usuario;
    await openDashboard();
  } catch (error) {
    showMessage(authMessage, error.message);
  }
});

async function openDashboard() {
  try {
    const data = await api("/api/auth/me");
    currentUser = data.usuario;
    authPage.classList.add("hidden");
    appPage.classList.remove("hidden");
    document.getElementById("welcomeName").textContent = currentUser.nome;
    document.getElementById("sidebarName").textContent = currentUser.nome;
    document.getElementById("avatarLetter").textContent = currentUser.nome.charAt(0).toUpperCase();
    document.getElementById("date").value = new Date().toISOString().slice(0, 10);
    await loadDashboard();
    await loadTransactions();
  } catch (error) {
    logout();
    showMessage(authMessage, "Sua sessão expirou. Faça login novamente.");
  }
}

async function loadDashboard() {
  const data = await api("/api/dashboard");
  document.getElementById("balanceValue").textContent = money(data.resumo.saldo);
  document.getElementById("incomeValue").textContent = money(data.resumo.totalEntradas);
  document.getElementById("expenseValue").textContent = money(data.resumo.totalSaidas);
}

async function loadTransactions() {
  const data = await api("/api/transactions");
  const list = document.getElementById("transactionList");
  if (!data.lancamentos.length) {
    list.innerHTML = '<tr><td colspan="6" class="empty">Nenhuma movimentação cadastrada.</td></tr>';
    return;
  }

  list.innerHTML = data.lancamentos.map(item => `
    <tr>
      <td>${escapeHTML(item.descricao)}</td>
      <td>${escapeHTML(item.categoria || "Geral")}</td>
      <td>${formatDate(item.data)}</td>
      <td><span class="pill ${item.tipo}">${item.tipo === "entrada" ? "Entrada" : "Saída"}</span></td>
      <td class="amount ${item.tipo}">${item.tipo === "entrada" ? "+" : "-"} ${money(item.valor)}</td>
      <td><button class="delete-button" data-delete="${item.id}" type="button">Excluir</button></td>
    </tr>
  `).join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatDate(value) {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

document.getElementById("transactionForm").addEventListener("submit", async event => {
  event.preventDefault();
  const body = {
    descricao: document.getElementById("description").value.trim(),
    valor: Number(document.getElementById("amount").value),
    tipo: document.getElementById("type").value,
    data: document.getElementById("date").value,
    categoria: document.getElementById("category").value.trim() || "Geral"
  };
  try {
    await api("/api/transactions", { method: "POST", body: JSON.stringify(body) });
    event.target.reset();
    document.getElementById("date").value = new Date().toISOString().slice(0, 10);
    showMessage(transactionMessage, "Movimentação adicionada com sucesso!", true);
    await loadDashboard();
    await loadTransactions();
  } catch (error) {
    showMessage(transactionMessage, error.message);
  }
});

document.getElementById("transactionList").addEventListener("click", async event => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  if (!confirm("Tem certeza que deseja excluir esta movimentação?")) return;
  try {
    await api(`/api/transactions/${button.dataset.delete}`, { method: "DELETE" });
    await loadDashboard();
    await loadTransactions();
    showMessage(transactionMessage, "Movimentação excluída.", true);
  } catch (error) {
    showMessage(transactionMessage, error.message);
  }
});

document.getElementById("refreshButton").addEventListener("click", async () => {
  try {
    await loadDashboard();
    await loadTransactions();
    showMessage(transactionMessage, "Dados atualizados.", true);
  } catch (error) {
    showMessage(transactionMessage, error.message);
  }
});

function logout() {
  token = null;
  currentUser = null;
  localStorage.removeItem("financeiro_token");
  appPage.classList.add("hidden");
  authPage.classList.remove("hidden");
  document.getElementById("loginForm").reset();
  document.getElementById("registerForm").reset();
  showLogin();
}
document.getElementById("logoutButton").addEventListener("click", logout);

if (token) openDashboard();
