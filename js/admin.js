import { KS_FIREBASE_CONFIG } from "./firebase-config.js";

const gate = document.getElementById("gate");
const gateNote = document.getElementById("gateNote");
const gateStatus = document.getElementById("gateStatus");
const loginForm = document.getElementById("loginForm");
const adminEl = document.getElementById("admin");
const whoEmail = document.getElementById("whoEmail");
const signOutBtn = document.getElementById("signOut");

const configured = KS_FIREBASE_CONFIG && KS_FIREBASE_CONFIG.apiKey !== "YOUR_API_KEY";

if (!configured) {
  gateNote.textContent = "Firebase isn't connected yet. Add your project keys to js/firebase-config.js to enable the admin panel.";
  loginForm.querySelectorAll("input,button").forEach((el) => (el.disabled = true));
} else {
  boot();
}

async function boot() {
  const [{ initializeApp }, authMod, fsMod] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js")
  ]);

  const app = initializeApp(KS_FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app);
  const fs = {
    db,
    doc: fsMod.doc, getDoc: fsMod.getDoc, setDoc: fsMod.setDoc,
    collection: fsMod.collection, addDoc: fsMod.addDoc, getDocs: fsMod.getDocs,
    query: fsMod.query, orderBy: fsMod.orderBy, deleteDoc: fsMod.deleteDoc,
    serverTimestamp: fsMod.serverTimestamp
  };
  const { signInWithEmailAndPassword, onAuthStateChanged, signOut } = authMod;

  onAuthStateChanged(auth, (user) => {
    if (user) {
      gate.hidden = true;
      adminEl.hidden = false;
      whoEmail.textContent = user.email || "Signed in";
      initAdmin(fs);
    } else {
      gate.hidden = false;
      adminEl.hidden = true;
    }
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    gateStatus.textContent = "";
    const email = document.getElementById("lEmail").value.trim();
    const pass = document.getElementById("lPass").value;
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err) {
      gateStatus.textContent = "Sign-in failed. Check the email and password and try again.";
      console.warn(err);
    }
  });

  signOutBtn.addEventListener("click", () => signOut(auth));
}

/* ---------------------------------------------------------------------
   Admin UI, wired once the user is authenticated
--------------------------------------------------------------------- */
function initAdmin(fs) {
  wireSidebar();
  wireProgress(fs);
  wireContactInfo(fs);
  SUBMISSION_PANELS.forEach((cfg) => wireSubmissionPanel(fs, cfg));
  wireUsersPanel(fs);
  OPERATIONS_PANELS.forEach((cfg) => wireOperationsPanel(fs, cfg));
}

function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function fmtDate(ts) {
  try {
    if (ts && typeof ts.toDate === "function") return ts.toDate().toLocaleString();
    if (ts instanceof Date) return ts.toLocaleString();
  } catch (e) {}
  return "";
}

/* ---------------------------------------------------------------------
   Sidebar nav (desktop tabs + mobile slide-out)
--------------------------------------------------------------------- */
function wireSidebar() {
  const items = document.querySelectorAll(".side__item");
  const side = document.getElementById("sideNav");
  const toggle = document.getElementById("sideToggle");

  items.forEach((item) => {
    item.addEventListener("click", () => {
      items.forEach((i) => i.classList.remove("active"));
      item.classList.add("active");
      document.querySelectorAll(".panel").forEach((p) => (p.hidden = true));
      const panel = document.getElementById("panel-" + item.dataset.tab);
      if (panel) panel.hidden = false;
      side.classList.remove("open");
    });
  });

  if (toggle) {
    toggle.addEventListener("click", () => {
      const open = side.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
}

/* ---------------------------------------------------------------------
   Progress tab
--------------------------------------------------------------------- */
function makeRow(templateId, item) {
  const tpl = document.getElementById(templateId) || buildFallbackTemplate(templateId);
  const node = tpl.content.firstElementChild.cloneNode(true);
  node.querySelector(".ir-title").value = item.title || "";
  node.querySelector(".ir-detail").value = item.detail || "";
  const status = node.querySelector(".ir-status");
  if (status) status.value = item.status === "progress" ? "progress" : "done";
  node.querySelector(".ir-remove").addEventListener("click", () => node.remove());
  return node;
}

// Templates are built in JS (kept out of admin.html to keep that file shorter).
function buildFallbackTemplate(id) {
  const tpl = document.createElement("template");
  tpl.id = id;
  if (id === "itemRowTpl") {
    tpl.innerHTML =
      '<li class="itemrow"><div class="itemrow__fields">' +
      '<input class="ir-title" type="text" placeholder="Title">' +
      '<input class="ir-detail" type="text" placeholder="Detail (one short line)">' +
      '<select class="ir-status"><option value="done">Done</option><option value="progress">In progress</option></select>' +
      '</div><button class="ir-remove" type="button" aria-label="Remove item">\u00D7</button></li>';
  } else {
    tpl.innerHTML =
      '<li class="itemrow"><div class="itemrow__fields itemrow__fields--simple">' +
      '<input class="ir-title" type="text" placeholder="Title">' +
      '<input class="ir-detail" type="text" placeholder="Detail (one short line)">' +
      '</div><button class="ir-remove" type="button" aria-label="Remove item">\u00D7</button></li>';
  }
  document.body.appendChild(tpl);
  return tpl;
}

function readRows(listEl, withStatus) {
  return Array.prototype.map.call(listEl.children, (row) => {
    const title = row.querySelector(".ir-title").value.trim();
    const detail = row.querySelector(".ir-detail").value.trim();
    const item = { title, detail };
    if (withStatus) item.status = row.querySelector(".ir-status").value;
    return item;
  }).filter((i) => i.title);
}

async function wireProgress(fs) {
  const todayList = document.getElementById("todayList");
  const remainingList = document.getElementById("remainingList");
  const saveMsg = document.getElementById("progressSaveMsg");

  let data = { today: [], remaining: [] };
  try {
    const snap = await fs.getDoc(fs.doc(fs.db, "content", "progress"));
    if (snap.exists()) data = snap.data();
  } catch (err) { console.warn(err); }

  (data.today || []).forEach((item) => todayList.appendChild(makeRow("itemRowTpl", item)));
  (data.remaining || []).forEach((item) => remainingList.appendChild(makeRow("remainingRowTpl", item)));

  document.getElementById("addToday").addEventListener("click", () => {
    todayList.appendChild(makeRow("itemRowTpl", { title: "", detail: "", status: "done" }));
  });
  document.getElementById("addRemaining").addEventListener("click", () => {
    remainingList.appendChild(makeRow("remainingRowTpl", { title: "", detail: "" }));
  });

  document.getElementById("saveProgress").addEventListener("click", async () => {
    const payload = { today: readRows(todayList, true), remaining: readRows(remainingList, false) };
    saveMsg.textContent = "Saving\u2026";
    try {
      await fs.setDoc(fs.doc(fs.db, "content", "progress"), payload);
      saveMsg.textContent = "Saved. The homepage will reflect this on next load.";
    } catch (err) {
      saveMsg.textContent = "Could not save \u2014 check your Firestore rules and connection.";
      console.warn(err);
    }
  });
}

/* ---------------------------------------------------------------------
   Contact info tab
--------------------------------------------------------------------- */
async function wireContactInfo(fs) {
  const form = document.getElementById("contactSettingsForm");
  const saveMsg = document.getElementById("contactSaveMsg");
  try {
    const snap = await fs.getDoc(fs.doc(fs.db, "content", "contact"));
    if (snap.exists()) {
      const c = snap.data();
      document.getElementById("cEmail").value = c.email || "";
      document.getElementById("cPhone").value = c.phone || "";
      document.getElementById("cLocation").value = c.location || "";
    }
  } catch (err) { console.warn(err); }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      email: document.getElementById("cEmail").value.trim(),
      phone: document.getElementById("cPhone").value.trim(),
      location: document.getElementById("cLocation").value.trim()
    };
    saveMsg.textContent = "Saving\u2026";
    try {
      await fs.setDoc(fs.doc(fs.db, "content", "contact"), payload, { merge: true });
      saveMsg.textContent = "Saved.";
    } catch (err) {
      saveMsg.textContent = "Could not save \u2014 check your Firestore rules.";
      console.warn(err);
    }
  });
}

/* ---------------------------------------------------------------------
   Submission panels: contact messages / volunteers / donations / feedback
   Read-only lists, newest first, rendered as cards.
--------------------------------------------------------------------- */
function emailLink(email) {
  if (!email) return "";
  return '<a href="mailto:' + escapeHtml(email) + '">' + escapeHtml(email) + "</a>";
}

const RATING_LABELS = { "5": "Excellent", "4": "Good", "3": "Okay", "2": "Needs work", "1": "Not convinced" };

const SUBMISSION_PANELS = [
  {
    key: "contact-submissions", collection: "contact_submissions",
    shape: (d) => ({
      name: d.name || "Anonymous", tag: d.role || "",
      rows: [d.email ? ["Email", emailLink(d.email)] : null, d.phone ? ["Phone", escapeHtml(d.phone)] : null].filter(Boolean),
      body: d.message || ""
    })
  },
  {
    key: "volunteers", collection: "volunteers",
    shape: (d) => ({
      name: d.name || "Anonymous", tag: d.availability || "",
      rows: [
        d.email ? ["Email", emailLink(d.email)] : null,
        d.phone ? ["Phone", escapeHtml(d.phone)] : null,
        d.location ? ["Location", escapeHtml(d.location)] : null
      ].filter(Boolean),
      body: d.message || ""
    })
  },
  {
    key: "donations", collection: "donations",
    shape: (d) => ({
      name: d.name || "Anonymous", tag: d.type || "",
      rows: [
        d.email ? ["Email", emailLink(d.email)] : null,
        d.phone ? ["Phone", escapeHtml(d.phone)] : null,
        d.amount ? ["Amount", escapeHtml(d.amount)] : null
      ].filter(Boolean),
      body: d.message || ""
    })
  },
  {
    key: "feedback", collection: "feedback",
    shape: (d) => ({
      name: d.name || "Anonymous", tag: RATING_LABELS[d.rating] || "",
      rows: [d.email ? ["Email", emailLink(d.email)] : null].filter(Boolean),
      body: d.message || ""
    })
  }
];

async function wireSubmissionPanel(fs, cfg) {
  const listEl = document.getElementById("list-" + cfg.key);
  const emptyEl = document.getElementById("empty-" + cfg.key);
  const countEl = document.getElementById("count-" + cfg.key);
  const refreshBtn = document.querySelector('[data-refresh="' + cfg.collection + '"]');

  async function load() {
    listEl.innerHTML = "";
    emptyEl.hidden = true;
    try {
      const q = fs.query(fs.collection(fs.db, cfg.collection), fs.orderBy("createdAt", "desc"));
      const snap = await fs.getDocs(q);
      if (countEl) countEl.textContent = snap.size ? String(snap.size) : "";
      if (snap.empty) { emptyEl.hidden = false; return; }
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const shaped = cfg.shape(d);
        const li = document.createElement("li");
        li.className = "card";
        const rowsHtml = shaped.rows.map(([label, val]) => '<p class="card__row"><b>' + escapeHtml(label) + ":</b> " + val + "</p>").join("");
        li.innerHTML =
          '<div class="card__head"><div><span class="card__name">' + escapeHtml(shaped.name) + "</span>" +
          (shaped.tag ? '<span class="card__tag">' + escapeHtml(shaped.tag) + "</span>" : "") + "</div>" +
          '<span class="card__meta">' + escapeHtml(fmtDate(d.createdAt)) + "</span></div>" +
          (shaped.body ? '<p class="card__body">' + escapeHtml(shaped.body) + "</p>" : "") +
          rowsHtml;
        listEl.appendChild(li);
      });
    } catch (err) {
      emptyEl.hidden = false;
      emptyEl.textContent = "Could not load \u2014 check your Firestore rules.";
      console.warn(err);
    }
  }

  if (refreshBtn) refreshBtn.addEventListener("click", load);
  load();
}

/* ---------------------------------------------------------------------
   Users panel: master directory table (read-only)
--------------------------------------------------------------------- */
async function wireUsersPanel(fs) {
  const tbody = document.getElementById("tbody-users");
  const emptyEl = document.getElementById("empty-users");
  const countEl = document.getElementById("count-users");
  const refreshBtn = document.querySelector('[data-refresh="users"]');

  async function load() {
    tbody.innerHTML = "";
    emptyEl.hidden = true;
    try {
      const q = fs.query(fs.collection(fs.db, "users"), fs.orderBy("createdAt", "desc"));
      const snap = await fs.getDocs(q);
      if (countEl) countEl.textContent = snap.size ? String(snap.size) : "";
      if (snap.empty) { emptyEl.hidden = false; return; }
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const tr = document.createElement("tr");
        tr.innerHTML =
          "<td>" + escapeHtml(d.name) + "</td>" +
          "<td>" + emailLink(d.email) + "</td>" +
          "<td>" + escapeHtml(d.phone) + "</td>" +
          "<td>" + escapeHtml(d.location) + "</td>" +
          "<td>" + escapeHtml(d.purpose) + "</td>" +
          "<td>" + escapeHtml(fmtDate(d.createdAt)) + "</td>";
        tbody.appendChild(tr);
      });
    } catch (err) {
      emptyEl.hidden = false;
      emptyEl.textContent = "Could not load \u2014 check your Firestore rules.";
      console.warn(err);
    }
  }

  if (refreshBtn) refreshBtn.addEventListener("click", load);
  load();
}

/* ---------------------------------------------------------------------
   Operations panels: beneficiaries / food distribution / expenses
   Add-form + table + delete. Entered only from this admin panel.
--------------------------------------------------------------------- */
const OPERATIONS_PANELS = [
  {
    key: "beneficiaries", collection: "beneficiaries",
    formId: "form-beneficiaries", tbodyId: "tbody-beneficiaries", emptyId: "empty-beneficiaries",
    fields: [
      { input: "beName", key: "name" },
      { input: "bePhone", key: "phone" },
      { input: "beLocation", key: "location" },
      { input: "beCategory", key: "category" },
      { input: "beNotes", key: "notes" }
    ],
    columns: ["name", "phone", "location", "category", "notes"],
    dateColumn: "createdAt"
  },
  {
    key: "food-distribution", collection: "food_distribution",
    formId: "form-food-distribution", tbodyId: "tbody-food-distribution", emptyId: "empty-food-distribution",
    fields: [
      { input: "fdDate", key: "date" },
      { input: "fdLocation", key: "location" },
      { input: "fdMeals", key: "mealsServed" },
      { input: "fdCount", key: "beneficiariesCount" },
      { input: "fdNotes", key: "notes" }
    ],
    columns: ["date", "location", "mealsServed", "beneficiariesCount", "notes"]
  },
  {
    key: "expenses", collection: "expenses",
    formId: "form-expenses", tbodyId: "tbody-expenses", emptyId: "empty-expenses",
    fields: [
      { input: "exDate", key: "date" },
      { input: "exCategory", key: "category" },
      { input: "exAmount", key: "amount", number: true },
      { input: "exNote", key: "note" }
    ],
    columns: ["date", "category", "amount", "note"],
    isExpense: true
  }
];

async function wireOperationsPanel(fs, cfg) {
  const form = document.getElementById(cfg.formId);
  const tbody = document.getElementById(cfg.tbodyId);
  const emptyEl = document.getElementById(cfg.emptyId);
  const totalEl = cfg.isExpense ? document.getElementById("expenseTotal") : null;

  async function load() {
    tbody.innerHTML = "";
    emptyEl.hidden = true;
    let total = 0;
    try {
      const q = fs.query(fs.collection(fs.db, cfg.collection), fs.orderBy("createdAt", "desc"));
      const snap = await fs.getDocs(q);
      if (snap.empty) { emptyEl.hidden = false; if (totalEl) totalEl.textContent = ""; return; }
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (cfg.isExpense) total += Number(d.amount) || 0;
        const tr = document.createElement("tr");
        const cells = cfg.columns.map((c) => "<td>" + escapeHtml(d[c]) + "</td>").join("");
        tr.innerHTML = cells + '<td><button class="dt-remove" type="button" aria-label="Delete">\u00D7</button></td>';
        tr.querySelector(".dt-remove").addEventListener("click", async () => {
          if (!confirm("Delete this entry?")) return;
          try {
            await fs.deleteDoc(fs.doc(fs.db, cfg.collection, docSnap.id));
            load();
          } catch (err) { console.warn(err); alert("Could not delete \u2014 check your Firestore rules."); }
        });
        tbody.appendChild(tr);
      });
      if (totalEl) totalEl.textContent = "Total: \u20B9" + total.toLocaleString("en-IN");
    } catch (err) {
      emptyEl.hidden = false;
      emptyEl.textContent = "Could not load \u2014 check your Firestore rules.";
      console.warn(err);
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {};
    cfg.fields.forEach((f) => {
      const el = document.getElementById(f.input);
      payload[f.key] = f.number ? Number(el.value) || 0 : el.value.trim();
    });
    try {
      await fs.addDoc(fs.collection(fs.db, cfg.collection), { ...payload, createdAt: fs.serverTimestamp() });
      form.reset();
      load();
    } catch (err) {
      console.warn(err);
      alert("Could not save \u2014 check your Firestore rules.");
    }
  });

  load();
}
