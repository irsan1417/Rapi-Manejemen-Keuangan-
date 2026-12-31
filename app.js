const categories = {
  expense: ["Makanan", "Transportasi", "Belanja", "Tagihan", "Kesehatan", "Hiburan", "Pendidikan", "Lainnya"],
  income: ["Gaji", "Freelance", "Investasi", "Hadiah", "Usaha", "Lainnya"],
};

const today = new Date();
const dateInput = document.querySelector("#dateInput");
const transactionDialog = document.querySelector("#transactionDialog");
const transactionForm = document.querySelector("#transactionForm");
const toast = document.querySelector("#toast");
const authForm = document.querySelector("#authForm");
let supabaseClient = null;
let currentUser = null;
let transactions = [];
let activeType = "expense";
let editingId = null;
let toastTimeout;
let authMode = "signin";

const money = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function dateToInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function fetchTransactions() {
  const { data, error } = await supabaseClient
    .from("transactions")
    .select("id, user_id, type, amount, description, category, date")
    .order("date", { ascending: false });
  if (error) throw error;
  transactions = data ?? [];
  render();
}

function formatDate(value, options = { day: "numeric", month: "short", year: "numeric" }) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", options).format(new Date(year, month - 1, day));
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function currentMonthTransactions() {
  const currentMonth = monthKey(today);
  return transactions.filter((item) => item.date.startsWith(currentMonth));
}

function getTotals(items) {
  return items.reduce((totals, item) => {
    totals[item.type] += Number(item.amount);
    return totals;
  }, { income: 0, expense: 0 });
}

function sortedTransactions(items = transactions) {
  return [...items].sort((a, b) => b.date.localeCompare(a.date));
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderSummary() {
  const totals = getTotals(transactions);
  const monthItems = currentMonthTransactions();
  const monthlyTotals = getTotals(monthItems);

  document.querySelector("#balanceValue").textContent = money.format(totals.income - totals.expense);
  document.querySelector("#incomeValue").textContent = money.format(monthlyTotals.income);
  document.querySelector("#expenseValue").textContent = money.format(monthlyTotals.expense);
  document.querySelector("#incomeCount").textContent = `${monthItems.filter((item) => item.type === "income").length} transaksi bulan ini`;
  document.querySelector("#expenseCount").textContent = `${monthItems.filter((item) => item.type === "expense").length} transaksi bulan ini`;
}

function renderChart() {
  const chart = document.querySelector("#trendChart");
  chart.replaceChildren();
  const months = [];

  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(today.getFullYear(), today.getMonth() - offset, 1);
    const key = monthKey(date);
    const totals = getTotals(transactions.filter((item) => item.date.startsWith(key)));
    months.push({ key, label: new Intl.DateTimeFormat("id-ID", { month: "short" }).format(date), ...totals });
  }

  const maximum = Math.max(1, ...months.flatMap((month) => [month.income, month.expense]));
  for (const month of months) {
    const column = createElement("div", "chart-month");
    const bars = createElement("div", "bar-pair");
    for (const [type, value] of [["income", month.income], ["expense", month.expense]]) {
      const bar = createElement("div", `bar bar-${type}`);
      const height = value === 0 ? 2 : Math.max(5, (value / maximum) * 132);
      bar.style.height = `${height}px`;
      bar.title = `${type === "income" ? "Pemasukan" : "Pengeluaran"}: ${money.format(value)}`;
      bars.append(bar);
    }
    const label = createElement("span", "month-label", month.label);
    column.append(bars, label);
    chart.append(column);
  }
}

function renderCategories() {
  const list = document.querySelector("#categoryList");
  list.replaceChildren();
  const totals = new Map();
  for (const item of currentMonthTransactions()) {
    if (item.type === "expense") totals.set(item.category, (totals.get(item.category) || 0) + Number(item.amount));
  }

  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (ranked.length === 0) {
    list.append(createElement("p", "category-empty", "Belum ada pengeluaran bulan ini."));
    return;
  }

  const maxAmount = ranked[0][1];
  for (const [category, amount] of ranked) {
    const row = createElement("div", "category-row");
    const meta = createElement("div", "category-meta");
    meta.append(createElement("span", "", category), createElement("strong", "", money.format(amount)));
    const track = createElement("div", "category-track");
    const fill = createElement("div", "category-fill");
    fill.style.width = `${Math.max(4, (amount / maxAmount) * 100)}%`;
    track.append(fill);
    row.append(meta, track);
    list.append(row);
  }
}

function createTransactionRow(item, showActions = false) {
  const row = createElement("article", "transaction-row");
  const main = createElement("div", "transaction-main");
  const mark = createElement("span", `transaction-mark ${item.type}`, item.type === "income" ? "↓" : "↑");
  mark.setAttribute("aria-hidden", "true");
  const details = createElement("div", "transaction-details");
  details.append(
    createElement("div", "transaction-name", item.description),
    createElement("div", "transaction-category", item.category),
  );
  main.append(mark, details);

  const date = createElement("div", "transaction-date", formatDate(item.date));
  const amount = createElement("div", `transaction-amount ${item.type}`, `${item.type === "income" ? "+" : "−"}${money.format(Number(item.amount))}`);
  row.append(main, date, amount);

  if (showActions) {
    const actions = createElement("div", "transaction-actions");
    const editButton = createElement("button", "small-action", "Ubah");
    editButton.type = "button";
    editButton.setAttribute("aria-label", `Ubah transaksi ${item.description}`);
    editButton.addEventListener("click", () => openDialog(item));
    const deleteButton = createElement("button", "small-action delete", "Hapus");
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Hapus transaksi ${item.description}`);
    deleteButton.addEventListener("click", () => deleteTransaction(item.id));
    actions.append(editButton, deleteButton);
    row.append(actions);
  }
  return row;
}

function renderRecent() {
  const list = document.querySelector("#recentList");
  list.replaceChildren();
  const recent = sortedTransactions().slice(0, 5);
  if (recent.length === 0) {
    list.append(createElement("p", "empty-state", "Belum ada transaksi. Tambahkan catatan pertamamu."));
    return;
  }
  recent.forEach((item) => list.append(createTransactionRow(item)));
}

function renderCategoryFilter() {
  const filter = document.querySelector("#categoryFilter");
  const selected = filter.value;
  const allCategories = [...new Set(transactions.map((item) => item.category))].sort((a, b) => a.localeCompare(b, "id"));
  filter.replaceChildren(new Option("Semua kategori", "all"));
  allCategories.forEach((category) => filter.add(new Option(category, category)));
  if (allCategories.includes(selected)) filter.value = selected;
}

function renderAllTransactions() {
  const list = document.querySelector("#allTransactionsList");
  const query = document.querySelector("#searchInput").value.trim().toLocaleLowerCase("id");
  const type = document.querySelector("#typeFilter").value;
  const category = document.querySelector("#categoryFilter").value;
  const filtered = sortedTransactions().filter((item) => {
    const matchesText = `${item.description} ${item.category}`.toLocaleLowerCase("id").includes(query);
    return matchesText && (type === "all" || item.type === type) && (category === "all" || item.category === category);
  });

  list.replaceChildren();
  if (filtered.length === 0) {
    list.append(createElement("p", "empty-state", "Tidak ada transaksi yang cocok dengan pencarian."));
  } else {
    filtered.forEach((item) => list.append(createTransactionRow(item, true)));
  }
  document.querySelector("#resultsCount").textContent = `Menampilkan ${filtered.length} dari ${transactions.length} transaksi`;
}

function render() {
  renderSummary();
  renderChart();
  renderCategories();
  renderRecent();
  renderCategoryFilter();
  renderAllTransactions();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function setAuthMessage(message, isError = false) {
  const element = document.querySelector("#authMessage");
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

function setAuthMode(mode) {
  authMode = mode;
  const isSignUp = mode === "signup";
  document.querySelector("#authTitle").textContent = isSignUp ? "Buat akun baru" : "Masuk ke akunmu";
  document.querySelector("#authDescription").textContent = isSignUp
    ? "Mulai catat keuanganmu dengan aman."
    : "Masuk untuk melihat catatan keuanganmu.";
  document.querySelector("#authSubmitButton").textContent = isSignUp ? "Daftar" : "Masuk";
  document.querySelector("#passwordInput").autocomplete = isSignUp ? "new-password" : "current-password";
  document.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.authMode === mode);
  });
  setAuthMessage("");
}

async function applySession(session) {
  const nextUser = session?.user ?? null;
  const userChanged = currentUser?.id !== nextUser?.id;
  currentUser = nextUser;
  const authGate = document.querySelector("#authGate");
  const appShell = document.querySelector("#appShell");

  if (!currentUser) {
    transactions = [];
    appShell.hidden = true;
    authGate.hidden = false;
    render();
    return;
  }

  authGate.hidden = true;
  appShell.hidden = false;
  document.querySelector("#userEmail").textContent = currentUser.email ?? "Akun";
  if (userChanged) {
    try {
      await fetchTransactions();
    } catch (error) {
      showToast(`Gagal memuat transaksi: ${error.message}`);
    }
  }
}

function initializeSupabase() {
  const authForm = document.querySelector("#authForm");
  const authModeSwitch = document.querySelector("#authModeSwitch");
  const configNotice = document.querySelector("#configNotice");
  const config = window.RAPI_CONFIG ?? {};

  if (!window.supabase?.createClient) {
    authForm.hidden = true;
    authModeSwitch.hidden = true;
    configNotice.hidden = false;
    configNotice.textContent = "Layanan login belum termuat. Periksa koneksi internet lalu muat ulang halaman.";
    return;
  }
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    authForm.hidden = true;
    authModeSwitch.hidden = true;
    configNotice.hidden = false;
    configNotice.textContent = "Supabase belum dikonfigurasi. Isi supabaseUrl dan supabaseAnonKey pada config.js.";
    return;
  }

  configNotice.hidden = true;
  supabaseClient = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    queueMicrotask(() => { void applySession(session); });
  });
  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) {
      setAuthMessage(`Gagal memeriksa sesi: ${error.message}`, true);
      return;
    }
    void applySession(data.session);
  });
}

async function submitAuth(event) {
  event.preventDefault();
  if (!supabaseClient || !authForm.reportValidity()) return;

  const submitButton = document.querySelector("#authSubmitButton");
  submitButton.disabled = true;
  setAuthMessage(authMode === "signup" ? "Membuat akun..." : "Memeriksa akun...");
  const email = document.querySelector("#emailInput").value.trim();
  const password = document.querySelector("#passwordInput").value;

  try {
    if (authMode === "signup") {
      const { data, error } = await supabaseClient.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) {
        setAuthMessage("Akun dibuat. Periksa email untuk konfirmasi, lalu masuk.");
      } else {
        setAuthMessage("Akun berhasil dibuat.");
      }
    } else {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setAuthMessage("Berhasil masuk.");
    }
  } catch (error) {
    setAuthMessage(error.message || "Proses autentikasi gagal.", true);
  } finally {
    submitButton.disabled = false;
  }
}

function switchView(viewName) {
  const isTransactions = viewName === "transactions";
  document.querySelector("#dashboardView").classList.toggle("is-hidden", isTransactions);
  document.querySelector("#transactionsView").classList.toggle("is-hidden", !isTransactions);
  document.querySelector("#pageTitle").textContent = isTransactions ? "Semua transaksi" : "Ringkasan keuangan";
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("is-active", item.dataset.view === viewName));
}

function updateCategoryOptions(type, selectedCategory) {
  const select = document.querySelector("#categoryInput");
  select.replaceChildren(...categories[type].map((category) => new Option(category, category)));
  if (selectedCategory && categories[type].includes(selectedCategory)) select.value = selectedCategory;
}

function setType(type) {
  activeType = type;
  document.querySelector("#transactionType").value = type;
  document.querySelectorAll(".type-option").forEach((button) => button.classList.toggle("is-selected", button.dataset.type === type));
  updateCategoryOptions(type);
}

function openDialog(item = null) {
  editingId = item?.id ?? null;
  document.querySelector("#dialogTitle").textContent = item ? "Ubah transaksi" : "Tambah transaksi";
  document.querySelector("#saveTransactionButton").textContent = item ? "Simpan perubahan" : "Simpan transaksi";
  setType(item?.type ?? "expense");
  document.querySelector("#amountInput").value = item?.amount ?? "";
  document.querySelector("#descriptionInput").value = item?.description ?? "";
  document.querySelector("#dateInput").value = item?.date ?? dateToInput(today);
  if (item) updateCategoryOptions(item.type, item.category);
  transactionDialog.showModal();
  document.querySelector("#amountInput").focus();
}

function closeDialog() {
  transactionDialog.close();
}

async function deleteTransaction(id) {
  const item = transactions.find((transaction) => transaction.id === id);
  if (!item || !window.confirm(`Hapus transaksi "${item.description}"?`)) return;
  try {
    const { error } = await supabaseClient.from("transactions").delete().eq("id", id);
    if (error) throw error;
    transactions = transactions.filter((transaction) => transaction.id !== id);
    render();
    showToast("Transaksi berhasil dihapus.");
  } catch (error) {
    showToast(`Gagal menghapus transaksi: ${error.message}`);
  }
}

function exportCsv() {
  const rows = [["Tanggal", "Jenis", "Nama transaksi", "Kategori", "Nominal"]];
  for (const item of sortedTransactions()) {
    rows.push([item.date, item.type === "income" ? "Pemasukan" : "Pengeluaran", item.description, item.category, String(item.amount)]);
  }
  const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `rapi-transaksi-${dateToInput(today)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("File CSV berhasil disiapkan.");
}

document.querySelector("#todayLabel").textContent = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(today);
dateInput.value = dateToInput(today);
updateCategoryOptions(activeType);
initializeSupabase();

document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => switchView(button.dataset.view)));
document.querySelector("#addTransactionButton").addEventListener("click", () => openDialog());
document.querySelector("#closeDialogButton").addEventListener("click", closeDialog);
document.querySelector("#cancelDialogButton").addEventListener("click", closeDialog);
document.querySelectorAll(".type-option").forEach((button) => button.addEventListener("click", () => setType(button.dataset.type)));
document.querySelector("#searchInput").addEventListener("input", renderAllTransactions);
document.querySelector("#typeFilter").addEventListener("change", renderAllTransactions);
document.querySelector("#categoryFilter").addEventListener("change", renderAllTransactions);
document.querySelector("#exportButton").addEventListener("click", exportCsv);
document.querySelectorAll("[data-auth-mode]").forEach((button) => button.addEventListener("click", () => setAuthMode(button.dataset.authMode)));
authForm.addEventListener("submit", submitAuth);
document.querySelector("#signOutButton").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) showToast(`Gagal keluar: ${error.message}`);
});

transactionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!transactionForm.reportValidity()) return;
  const transaction = {
    type: activeType,
    amount: Number(document.querySelector("#amountInput").value),
    description: document.querySelector("#descriptionInput").value.trim(),
    category: document.querySelector("#categoryInput").value,
    date: dateInput.value,
  };
  const submitButton = document.querySelector("#saveTransactionButton");
  submitButton.disabled = true;
  try {
    if (editingId) {
      const { data, error } = await supabaseClient.from("transactions").update(transaction).eq("id", editingId).select().single();
      if (error) throw error;
      transactions = transactions.map((item) => item.id === editingId ? data : item);
    } else {
      const { data, error } = await supabaseClient.from("transactions").insert({ ...transaction, user_id: currentUser.id }).select().single();
      if (error) throw error;
      transactions.push(data);
    }
    render();
    closeDialog();
    transactionForm.reset();
    setType("expense");
    showToast(editingId ? "Perubahan transaksi disimpan." : "Transaksi berhasil ditambahkan.");
    editingId = null;
  } catch (error) {
    showToast(`Gagal menyimpan transaksi: ${error.message}`);
  } finally {
    submitButton.disabled = false;
  }
});

transactionDialog.addEventListener("click", (event) => {
  if (event.target === transactionDialog) closeDialog();
});

setAuthMode("signin");