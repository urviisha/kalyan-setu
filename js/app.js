/* Kalyan Setu -- data layer: Cloud Firestore when configured, static fallback otherwise. */
import { KS_FIREBASE_CONFIG, KS_FALLBACK_EMAIL } from "./firebase-config.js";

/* ---------------------------------------------------------------------
   Fallback content -- shown until Firebase is connected (or if a read
   fails). The admin panel's Progress / Contact info tabs edit this same
   shape of data in Firestore; whatever is saved there overrides this.
--------------------------------------------------------------------- */
const FALLBACK_PROGRESS = {
  today: [
    { title: "Trademark search completed", detail: "\u201CKALYANSETU\u201D \u2014 no active similar mark found.", status: "done" },
    { title: "MCA account created", detail: "MCA account created successfully.", status: "done" },
    { title: "SPICe+ Part A", detail: "Company incorporation process initiated.", status: "done" },
    { title: "Business activity (NIC code) selected", detail: "56100 \u2014 restaurants and mobile food service activities.", status: "done" },
    { title: "Company names shortlisted", detail: "Kalyansetu Private Limited \u00B7 Shubhodaya Private Limited.", status: "done" }
  ],
  remaining: [
    { title: "Company incorporation", detail: "Completing registration and legal setup." },
    { title: "Domain", detail: "Securing a permanent web address." },
    { title: "Pilot location", detail: "Finalising the first place we serve from." },
    { title: "Supplier network", detail: "Sourcing partners for fresh, affordable ingredients." },
    { title: "Kitchen equipment", detail: "Setting up hygienic cooking and serving equipment." },
    { title: "Founding team", detail: "Bringing on the people who will run day-to-day operations." },
    { title: "Marketing and pilot launch", detail: "Announcing and opening the first Kalyan Setu meal point." }
  ]
};

const FALLBACK_CONTACT = {
  email: KS_FALLBACK_EMAIL,
  phone: "",
  location: "Kerala, India"
};

/* ---------------------------------------------------------------------
   Try to boot Firestore. If the config is still the placeholder, or the
   module fails to load, db stays null and every call below quietly uses
   the fallback data / mailto fallback instead.
--------------------------------------------------------------------- */
let db = null;
let fsCollection, fsAddDoc, fsServerTimestamp, fsDoc, fsGetDoc;

async function initFirebase() {
  if (!KS_FIREBASE_CONFIG || KS_FIREBASE_CONFIG.apiKey === "YOUR_API_KEY") return null;
  try {
    const [{ initializeApp }, firestore] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js")
    ]);
    ({ collection: fsCollection, addDoc: fsAddDoc, serverTimestamp: fsServerTimestamp, doc: fsDoc, getDoc: fsGetDoc } = firestore);
    const app = initializeApp(KS_FIREBASE_CONFIG);
    return firestore.getFirestore(app);
  } catch (err) {
    console.warn("Kalyan Setu: Firebase not available, using built-in content.", err);
    return null;
  }
}

const ready = initFirebase().then((d) => { db = d; return d; });

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

/* ---------------------------------------------------------------------
   Progress / current stage section
--------------------------------------------------------------------- */
async function loadProgress() {
  await ready;
  if (db) {
    try {
      const snap = await fsGetDoc(fsDoc(db, "content", "progress"));
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.today) && Array.isArray(data.remaining)) return data;
      }
    } catch (err) {
      console.warn("Kalyan Setu: could not load progress from Firestore, using fallback.", err);
    }
  }
  return FALLBACK_PROGRESS;
}

function renderStep(item, isDone) {
  const li = document.createElement("li");
  const status = item.status === "progress" ? "progress" : isDone ? "done" : "upcoming";
  li.className = "step step--" + status;
  const tagText = status === "done" ? "Done" : status === "progress" ? "In progress" : "Upcoming";
  li.innerHTML =
    '<span class="step__node" aria-hidden="true"></span>' +
    "<h4>" + escapeHtml(item.title) + "</h4>" +
    '<span class="step__tag">' + tagText + "</span>" +
    "<p>" + escapeHtml(item.detail || "") + "</p>";
  return li;
}

async function renderProgress() {
  const listToday = document.getElementById("listToday");
  const listRemaining = document.getElementById("listRemaining");
  const mDone = document.getElementById("mDone");
  const mTotal = document.getElementById("mTotal");
  const meter = document.getElementById("meter");
  const meterTrack = document.getElementById("meterTrack");
  if (!listToday || !listRemaining) return;

  const data = await loadProgress();
  const todayItems = data.today || [];
  const remainingItems = data.remaining || [];

  todayItems.forEach((item) => listToday.appendChild(renderStep(item, true)));
  remainingItems.forEach((item) => listRemaining.appendChild(renderStep(item, false)));

  const doneCount = todayItems.filter((i) => i.status !== "progress").length;
  const total = todayItems.length + remainingItems.length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  if (meter) meter.style.setProperty("--p", pct + "%");
  if (meterTrack) meterTrack.setAttribute("aria-valuenow", String(pct));
  if (mTotal) mTotal.textContent = String(total);

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      if (entry.target === meter && mDone && window.ksCountUp) window.ksCountUp(mDone, doneCount, 1200);
      io.unobserve(entry.target);
    });
  }, { threshold: 0.25 });
  [listToday, listRemaining, meter].forEach((el) => { if (el) { el.classList.add("rail"); io.observe(el); } });
}

/* ---------------------------------------------------------------------
   Contact info block
--------------------------------------------------------------------- */
async function loadContact() {
  await ready;
  if (db) {
    try {
      const snap = await fsGetDoc(fsDoc(db, "content", "contact"));
      if (snap.exists()) return { ...FALLBACK_CONTACT, ...snap.data() };
    } catch (err) {
      console.warn("Kalyan Setu: could not load contact info from Firestore, using fallback.", err);
    }
  }
  return FALLBACK_CONTACT;
}

async function renderContact() {
  const host = document.getElementById("contactInfo");
  const socials = document.getElementById("socials");
  if (!host) return;
  const c = await loadContact();
  const rows = [];
  if (c.email) rows.push('<a href="mailto:' + c.email + '">' + c.email + "</a>");
  if (c.phone) rows.push('<a href="tel:' + c.phone.replace(/\s+/g, "") + '">' + c.phone + "</a>");
  if (c.location) rows.push("<span>" + escapeHtml(c.location) + "</span>");
  host.innerHTML = rows.join("");
  if (socials && c.email) socials.innerHTML = '<a href="mailto:' + c.email + '">Email</a>';
}

/* ---------------------------------------------------------------------
   Generic form wiring
   -------------------------------------------------------------------
   Every public form (contact, volunteer, donate, feedback) follows the
   same pattern: validate required fields, write a document to its own
   Firestore collection, ALSO log a short record into "users" (the master
   directory), and fall back to opening the visitor's email app if
   Firestore isn't reachable.
--------------------------------------------------------------------- */
function openMailFallback(subjectLine, payload) {
  const to = KS_FALLBACK_EMAIL;
  const subject = encodeURIComponent(subjectLine);
  const lines = Object.keys(payload)
    .filter((k) => payload[k] && k !== "website")
    .map((k) => k + ": " + payload[k]);
  const body = encodeURIComponent(lines.join("\n"));
  window.location.href = "mailto:" + to + "?subject=" + subject + "&body=" + body;
}

function wireForm(opts) {
  const form = document.getElementById(opts.formId);
  if (!form) return;
  const statusEl = form.querySelector("[data-status]");
  const submitBtn = form.querySelector('button[type="submit"]');
  const submitLabel = submitBtn ? submitBtn.textContent : "Send";

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    statusEl.textContent = "";
    statusEl.className = "form__status";

    // Honeypot: bots fill every field, humans never see this one.
    if (form.website && form.website.value) return;

    const payload = {};
    opts.fields.forEach((f) => { payload[f] = (form[f] ? form[f].value : "").trim(); });

    let bad = false;
    opts.required.forEach((id) => {
      const input = document.getElementById(id);
      const ok = input.value.trim().length > 0;
      input.closest(".field").classList.toggle("bad", !ok);
      if (!ok) bad = true;
    });
    if (opts.emailField) {
      const emailInput = document.getElementById(opts.emailField);
      if (emailInput && emailInput.value.trim()) {
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim());
        emailInput.closest(".field").classList.toggle("bad", !emailOk);
        if (!emailOk) bad = true;
      }
    }
    if (bad) {
      statusEl.textContent = opts.validationMessage || "Please fill in the required fields.";
      statusEl.classList.add("err");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending\u2026";
    await ready;

    if (db) {
      try {
        await fsAddDoc(fsCollection(db, opts.collection), { ...payload, createdAt: fsServerTimestamp(), read: false });
        try {
          await fsAddDoc(fsCollection(db, "users"), {
            name: payload.name || "",
            email: payload.email || "",
            phone: payload.phone || "",
            location: payload.location || "",
            purpose: opts.purpose,
            createdAt: fsServerTimestamp()
          });
        } catch (err) { console.warn("Kalyan Setu: could not log to users directory.", err); }

        statusEl.textContent = opts.successMessage;
        statusEl.classList.add("ok");
        form.reset();
      } catch (err) {
        console.warn("Kalyan Setu: could not save to Firestore (" + opts.collection + ").", err);
        openMailFallback(opts.subject + " \u2014 " + (payload.name || "website visitor"), payload);
        statusEl.textContent = "We opened your email app instead \u2014 please hit send there.";
        statusEl.classList.add("ok");
      }
    } else {
      openMailFallback(opts.subject + " \u2014 " + (payload.name || "website visitor"), payload);
      statusEl.textContent = "We opened your email app so you can send this note directly.";
      statusEl.classList.add("ok");
    }

    submitBtn.disabled = false;
    submitBtn.textContent = submitLabel;
  });
}

function wireAllForms() {
  wireForm({
    formId: "contactForm",
    collection: "contact_submissions",
    purpose: "contact",
    fields: ["name", "email", "phone", "role", "message"],
    required: ["fName", "fEmail", "fMsg"],
    emailField: "fEmail",
    validationMessage: "Please fill in your name, a valid email and a message.",
    successMessage: "Thank you \u2014 your message has been sent. We'll get back to you soon.",
    subject: "Kalyan Setu contact form"
  });

  wireForm({
    formId: "volunteerForm",
    collection: "volunteers",
    purpose: "volunteer",
    fields: ["name", "email", "phone", "location", "availability", "message"],
    required: ["vName", "vEmail"],
    emailField: "vEmail",
    validationMessage: "Please share your name and a valid email so we can reach you.",
    successMessage: "Thank you for offering to volunteer \u2014 we'll be in touch.",
    subject: "Kalyan Setu volunteer sign-up"
  });

  wireForm({
    formId: "donateForm",
    collection: "donations",
    purpose: "donation",
    fields: ["name", "email", "phone", "type", "amount", "message"],
    required: ["dName", "dEmail"],
    emailField: "dEmail",
    validationMessage: "Please share your name and a valid email so we can follow up.",
    successMessage: "Thank you \u2014 we've received your support pledge and will reach out soon.",
    subject: "Kalyan Setu support / donation pledge"
  });

  wireForm({
    formId: "feedbackForm",
    collection: "feedback",
    purpose: "feedback",
    fields: ["name", "email", "rating", "message"],
    required: ["fbMessage"],
    emailField: "fbEmail",
    validationMessage: "Please write your feedback before sending.",
    successMessage: "Thank you for the feedback \u2014 it genuinely helps.",
    subject: "Kalyan Setu website feedback"
  });
}

/* ---------------------------------------------------------------------
   Boot
--------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", () => {
  renderProgress();
  renderContact();
  wireAllForms();
});
