/* =========================================================
   EXPENSE TRACKER — Core Logic
   Features: Full CRUD, localStorage persistence (JSON),
   totals via reduce/filter, search & category filters,
   dynamic dropdowns, themes, and dashboard breakdowns.
   ========================================================= */

const STORAGE_KEY = "expenseTracker_transactions";

// ---------- Dynamic Category Definitions ----------
const CATEGORIES = {
  income: [
    { value: "Salary", label: "Salary 💼" },
    { value: "Business", label: "Business 📈" },
    { value: "Investments", label: "Investments 🪙" },
    { value: "Gifts", label: "Gifts 🎁" },
    { value: "Other", label: "Other 🏷️" }
  ],
  expense: [
    { value: "Food", label: "Food 🍔" },
    { value: "Transport", label: "Transport 🚗" },
    { value: "Shopping", label: "Shopping 🛍️" },
    { value: "Bills", label: "Bills & Utilities 📄" },
    { value: "Entertainment", label: "Entertainment 🎬" },
    { value: "Health", label: "Health 🏥" },
    { value: "Rent", label: "Rent/Housing 🏠" },
    { value: "Other", label: "Other 🏷️" }
  ]
};

// ---------- State ----------
let transactions = [];          // array of {id, title, amount, type, category, date}
let editingId = null;           // id of transaction currently being edited

// ---------- DOM References ----------
const form = document.getElementById("transactionForm");
const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const transactionIdInput = document.getElementById("transactionId");

const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const formTitle = document.getElementById("formTitle");

const titleError = document.getElementById("titleError");
const amountError = document.getElementById("amountError");
const dateError = document.getElementById("dateError");

const balanceEl = document.getElementById("balance");
const totalIncomeEl = document.getElementById("totalIncome");
const totalExpenseEl = document.getElementById("totalExpense");

const transactionListEl = document.getElementById("transactionList");
const emptyStateEl = document.getElementById("emptyState");

const filterTypeEl = document.getElementById("filterType");
const filterCategoryEl = document.getElementById("filterCategory");
const searchInputEl = document.getElementById("searchInput");
const clearAllBtn = document.getElementById("clearAllBtn");

const toastEl = document.getElementById("toast");
const themeToggleBtn = document.getElementById("themeToggle");
const typeRadios = document.querySelectorAll('input[name="type"]');

// ---------- Theme Logic ----------
function initTheme() {
  const savedTheme = localStorage.getItem("theme") || "dark";
  if (savedTheme === "light") {
    document.body.classList.remove("theme-dark");
    document.body.classList.add("theme-light");
    themeToggleBtn.querySelector(".icon").textContent = "🌙";
  } else {
    document.body.classList.remove("theme-light");
    document.body.classList.add("theme-dark");
    themeToggleBtn.querySelector(".icon").textContent = "☀️";
  }
}

function toggleTheme() {
  if (document.body.classList.contains("theme-dark")) {
    document.body.classList.remove("theme-dark");
    document.body.classList.add("theme-light");
    localStorage.setItem("theme", "light");
    themeToggleBtn.querySelector(".icon").textContent = "🌙";
    showToast("Switched to Light Mode ☀️", "success");
  } else {
    document.body.classList.remove("theme-light");
    document.body.classList.add("theme-dark");
    localStorage.setItem("theme", "dark");
    themeToggleBtn.querySelector(".icon").textContent = "☀️";
    showToast("Switched to Dark Mode 🌙", "success");
  }
}

// ---------- Dynamic Category Helper ----------
function getSelectedType() {
  const checkedRadio = document.querySelector('input[name="type"]:checked');
  return checkedRadio ? checkedRadio.value : "expense";
}

function setSelectedType(value) {
  const radio = document.querySelector(`input[name="type"][value="${value}"]`);
  if (radio) {
    radio.checked = true;
    updateCategoryDropdown(value);
  }
}

function updateCategoryDropdown(type) {
  categoryInput.innerHTML = "";
  const list = CATEGORIES[type] || [];
  list.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat.value;
    opt.textContent = cat.label;
    categoryInput.appendChild(opt);
  });
}

function getCategoryEmoji(category, type) {
  const list = CATEGORIES[type] || [];
  const found = list.find(c => c.value === category);
  if (found) {
    return found.label.split(" ").pop() || "🏷️";
  }
  // Fallback to searching the alternate type
  const otherType = type === "income" ? "expense" : "income";
  const foundOther = (CATEGORIES[otherType] || []).find(c => c.value === category);
  if (foundOther) {
    return foundOther.label.split(" ").pop() || "🏷️";
  }
  return "🏷️";
}

// ---------- localStorage helpers (JSON serialization) ----------
function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    transactions = raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error("Failed to parse stored transactions:", err);
    transactions = [];
  }
}

function saveTransactions() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  } catch (err) {
    console.error("Failed to save transactions:", err);
    showToast("Could not save data (storage full?)", "error");
  }
}

// ---------- Toast ----------
let toastTimer = null;
function showToast(message, kind = "success") {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.className = `toast show ${kind}`;
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2200);
}

// ---------- Validation ----------
function validateForm(title, amount, date) {
  let valid = true;
  titleError.textContent = "";
  amountError.textContent = "";
  dateError.textContent = "";

  if (!title || title.trim().length === 0) {
    titleError.textContent = "Title is required.";
    valid = false;
  }

  if (amount === "" || isNaN(amount) || Number(amount) <= 0) {
    amountError.textContent = "Enter a valid amount greater than 0.";
    valid = false;
  }

  if (!date) {
    dateError.textContent = "Please select a date.";
    valid = false;
  }

  if (!valid) {
    shakeForm();
  }

  return valid;
}

function shakeForm() {
  form.classList.add("shake-animation");
  setTimeout(() => {
    form.classList.remove("shake-animation");
  }, 400);
}

// ---------- CRUD: Create / Update ----------
function handleFormSubmit(e) {
  e.preventDefault();

  const title = titleInput.value.trim();
  const amount = amountInput.value;
  const type = getSelectedType();
  const category = categoryInput.value;
  const date = dateInput.value;

  if (!validateForm(title, amount, date)) {
    return;
  }

  if (editingId) {
    // UPDATE existing transaction
    transactions = transactions.map((t) =>
      t.id === editingId
        ? { ...t, title, amount: Number(amount), type, category, date }
        : t
    );
    showToast("Transaction updated ✅", "success");
    exitEditMode();
  } else {
    // CREATE new transaction
    const newTransaction = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      title,
      amount: Number(amount),
      type,
      category,
      date,
    };
    transactions.push(newTransaction);
    showToast("Transaction added ✅", "success");
  }

  saveTransactions();
  form.reset();
  setSelectedType("expense");
  dateInput.value = todayISO();
  renderAll();
}

// ---------- CRUD: Delete ----------
function deleteTransaction(id) {
  const target = transactions.find((t) => t.id === id);
  if (!target) return;

  const confirmed = confirm(`Delete "${target.title}"? This cannot be undone.`);
  if (!confirmed) return;

  // Visual deletion fade-out
  const itemEl = document.querySelector(`.transaction-item .delete[data-id="${id}"]`)?.closest('.transaction-item');
  if (itemEl) {
    itemEl.classList.add("item-fade-out");
    setTimeout(() => {
      performDelete(id);
    }, 300);
  } else {
    performDelete(id);
  }
}

function performDelete(id) {
  transactions = transactions.filter((t) => t.id !== id);
  saveTransactions();
  showToast("Transaction deleted 🗑️", "success");

  if (editingId === id) exitEditMode();
  renderAll();
}

// ---------- CRUD: Read (start edit) ----------
function startEdit(id) {
  const t = transactions.find((tx) => tx.id === id);
  if (!t) return;

  editingId = id;
  transactionIdInput.value = id;
  titleInput.value = t.title;
  amountInput.value = t.amount;
  
  // Set type segment selection (updates category dropdown dynamically)
  setSelectedType(t.type);
  categoryInput.value = t.category;
  dateInput.value = t.date;

  formTitle.textContent = "Edit Transaction";
  submitBtn.textContent = "Save Changes";
  cancelEditBtn.classList.remove("hidden");

  window.scrollTo({ top: 0, behavior: "smooth" });
  titleInput.focus();
}

function exitEditMode() {
  editingId = null;
  transactionIdInput.value = "";
  formTitle.textContent = "Add Transaction";
  submitBtn.textContent = "Add Transaction";
  cancelEditBtn.classList.add("hidden");
}

// ---------- Totals (reduce) ----------
function calculateTotals(list) {
  const totalIncome = list
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalExpense = list
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const balance = totalIncome - totalExpense;

  return { totalIncome, totalExpense, balance };
}

function renderSummary() {
  const { totalIncome, totalExpense, balance } = calculateTotals(transactions);
  balanceEl.textContent = formatCurrency(balance);
  totalIncomeEl.textContent = formatCurrency(totalIncome);
  totalExpenseEl.textContent = formatCurrency(totalExpense);

  if (balance < 0) {
    balanceEl.style.color = "var(--color-expense)";
  } else if (balance > 0) {
    balanceEl.style.color = "var(--color-income)";
  } else {
    balanceEl.style.color = "var(--color-text)";
  }
}

function renderCategoryBreakdown() {
  const breakdownSection = document.getElementById("breakdownSection");
  const breakdownList = document.getElementById("breakdownList");

  // Filter only expenses
  const expenses = transactions.filter((t) => t.type === "expense");

  if (expenses.length === 0) {
    breakdownSection.classList.add("hidden");
    return;
  }

  breakdownSection.classList.remove("hidden");

  // Sum all expenses via reduce
  const totalExp = expenses.reduce((sum, t) => sum + t.amount, 0);

  // Group by category via reduce
  const categoryMap = expenses.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + t.amount;
    return acc;
  }, {});

  // Sort descending
  const sortedCategories = Object.entries(categoryMap).sort((a, b) => b[1] - a[1]);

  breakdownList.innerHTML = "";

  sortedCategories.forEach(([category, amount]) => {
    const percentage = totalExp > 0 ? Math.round((amount / totalExp) * 100) : 0;
    const emoji = getCategoryEmoji(category, "expense");

    const item = document.createElement("div");
    item.className = "breakdown-item";
    item.innerHTML = `
      <div class="breakdown-info">
        <span class="breakdown-label">${emoji} ${category}</span>
        <span>${formatCurrency(amount)} (${percentage}%)</span>
      </div>
      <div class="breakdown-bar-bg">
        <div class="breakdown-bar-fill" style="width: ${percentage}%"></div>
      </div>
    `;
    breakdownList.appendChild(item);
  });
}

function formatCurrency(value) {
  const sign = value < 0 ? "-" : "";
  return `${sign}₹${Math.abs(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// ---------- Filtering (filter) ----------
function getFilteredTransactions() {
  const typeFilter = filterTypeEl.value;
  const categoryFilter = filterCategoryEl.value;
  const search = searchInputEl.value.trim().toLowerCase();

  return transactions
    .filter((t) => typeFilter === "all" || t.type === typeFilter)
    .filter((t) => categoryFilter === "all" || t.category === categoryFilter)
    .filter((t) => t.title.toLowerCase().includes(search))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

function refreshCategoryFilterOptions() {
  const currentValue = filterCategoryEl.value;
  const uniqueCategories = [...new Set(transactions.map((t) => t.category))].sort();

  filterCategoryEl.innerHTML = '<option value="all">All Categories</option>';
  uniqueCategories.forEach((cat) => {
    const sampleTx = transactions.find(t => t.category === cat);
    const emoji = sampleTx ? getCategoryEmoji(cat, sampleTx.type) : "🏷️";

    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = `${emoji} ${cat}`;
    filterCategoryEl.appendChild(opt);
  });

  // Restore previous selection if still valid
  if (uniqueCategories.includes(currentValue)) {
    filterCategoryEl.value = currentValue;
  }
}

// ---------- Render list ----------
function renderTransactionList() {
  const list = getFilteredTransactions();
  transactionListEl.innerHTML = "";

  if (transactions.length === 0) {
    emptyStateEl.classList.remove("hidden");
    emptyStateEl.querySelector("p").textContent =
      "No transactions yet. Add your first one above! 📝";
    return;
  }

  if (list.length === 0) {
    emptyStateEl.classList.remove("hidden");
    emptyStateEl.querySelector("p").textContent =
      "No transactions match your filters. 🔍";
    return;
  }

  emptyStateEl.classList.add("hidden");

  list.forEach((t) => {
    const li = document.createElement("li");
    li.className = `transaction-item ${t.type}`;
    const emoji = getCategoryEmoji(t.category, t.type);

    li.innerHTML = `
      <div class="t-info">
        <div class="t-icon-circle">${emoji}</div>
        <div class="t-text">
          <span class="t-title">${escapeHTML(t.title)}</span>
          <span class="t-meta">${escapeHTML(t.category)} • ${formatDate(t.date)}</span>
        </div>
      </div>
      <div class="t-amount ${t.type}">
        ${t.type === "income" ? "+" : "-"}${formatCurrency(t.amount)}
      </div>
      <div class="t-actions">
        <button class="icon-btn edit" data-id="${t.id}">✏️ Edit</button>
        <button class="icon-btn delete" data-id="${t.id}">🗑️ Delete</button>
      </div>
    `;

    transactionListEl.appendChild(li);
  });

  // Attach event listeners
  transactionListEl.querySelectorAll(".edit").forEach((btn) => {
    btn.addEventListener("click", () => startEdit(btn.dataset.id));
  });
  transactionListEl.querySelectorAll(".delete").forEach((btn) => {
    btn.addEventListener("click", () => deleteTransaction(btn.dataset.id));
  });
}

// ---------- Utilities ----------
function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatDate(isoDate) {
  const d = new Date(isoDate);
  if (isNaN(d)) return isoDate;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().split("T")[0];
}

// ---------- Clear All ----------
function clearAllTransactions() {
  if (transactions.length === 0) {
    showToast("Nothing to clear.", "error");
    return;
  }
  const confirmed = confirm("This will delete ALL transactions permanently. Continue?");
  if (!confirmed) return;

  transactions = [];
  saveTransactions();
  exitEditMode();
  renderAll();
  showToast("All transactions cleared 🧹", "success");
}

// ---------- Master render ----------
function renderAll() {
  refreshCategoryFilterOptions();
  renderSummary();
  renderCategoryBreakdown();
  renderTransactionList();
}

// ---------- Event Listeners ----------
form.addEventListener("submit", handleFormSubmit);
cancelEditBtn.addEventListener("click", () => {
  form.reset();
  setSelectedType("expense");
  dateInput.value = todayISO();
  exitEditMode();
});

filterTypeEl.addEventListener("change", renderTransactionList);
filterCategoryEl.addEventListener("change", renderTransactionList);
searchInputEl.addEventListener("input", renderTransactionList);
clearAllBtn.addEventListener("click", clearAllTransactions);
themeToggleBtn.addEventListener("click", toggleTheme);

// Handle Segmented control change to update categories
typeRadios.forEach((radio) => {
  radio.addEventListener("change", (e) => {
    updateCategoryDropdown(e.target.value);
  });
});

// ---------- Init ----------
function init() {
  initTheme();
  loadTransactions();
  setSelectedType("expense"); // Start with expense selection
  dateInput.value = todayISO();
  renderAll();
}

init();
