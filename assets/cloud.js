import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import { getFirestore, addDoc, collection } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

const runtime = typeof __firebase_config === 'undefined' ? firebaseConfig : JSON.parse(__firebase_config);
const appId = typeof __app_id === 'undefined' ? 'motornews-os' : __app_id;
const app = initializeApp(runtime);
const auth = getAuth(app);
const db = getFirestore(app);

export function watchSession(callback) {
  return onAuthStateChanged(auth, callback);
}

export function authenticate(email, password, action) {
  const method = action === 'register' ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
  return method(auth, email, password);
}

export function endSession() {
  return signOut(auth);
}

export function saveTelemetry(email) {
  if (!auth.currentUser || auth.currentUser.isAnonymous) {
    return Promise.reject(Object.assign(new Error('Sessão de teste necessária.'), { code: 'auth/unauthenticated' }));
  }
  const records = collection(db, 'artifacts', appId, 'public', 'data', 'telemetry');
  return addDoc(records, { email, status: 'active', node: 'FEV-01', timestamp: new Date().toISOString() });
}
