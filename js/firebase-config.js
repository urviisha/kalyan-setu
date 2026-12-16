/*
  Kalyan Setu -- Firebase configuration
  -------------------------------------------------------------
  This site stores contact messages, volunteer sign-ups, donation pledges,
  feedback, and the admin panel's operational records (beneficiaries, food
  distribution logs, expenses, progress list, contact info) in Cloud
  Firestore.

  1. Go to https://console.firebase.google.com -> create a project.
  2. Project settings -> General -> "Your apps" -> Web app (</>) -> copy the
     config object it gives you into KS_FIREBASE_CONFIG below.
  3. Build -> Firestore Database -> Create database -> start in
     *production mode* -> pick a location.
  4. Open the Rules tab in Firestore, paste the contents of firestore.rules
     from this project, and click Publish.
  5. Build -> Authentication -> Sign-in method -> enable Email/Password.
  6. Build -> Authentication -> Users -> Add user -> create the one login
     you'll use to sign in to admin.html (your email + a strong password).

  Until you complete this, the public site still works: the homepage shows
  its built-in progress content, and every form (contact, volunteer,
  donate, feedback) falls back to opening the visitor's email app instead
  of saving a record. The admin panel needs a real config plus the
  Authentication user from step 6 to sign in.
*/
export const KS_FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

/* The contact address every form falls back to when Firebase isn't configured. */
export const KS_FALLBACK_EMAIL = "hello@kalyansetu.in";
