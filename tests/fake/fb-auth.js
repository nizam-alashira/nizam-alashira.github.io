// تسجيل دخول وهمي: الحسابات في window.__ACC، والحساب المفتوح في localStorage
const A = (window.__ACC = JSON.parse(sessionStorage.getItem("t_acc") || "null") || window.__ACC || {}),
  subs = [];
const keep = () => sessionStorage.setItem("t_acc", JSON.stringify(A));
const cur = () => JSON.parse(localStorage.getItem("t_user") || "null");
const set = u => {
  u ? localStorage.setItem("t_user", JSON.stringify(u)) : localStorage.removeItem("t_user");
  subs.forEach(f => setTimeout(() => f(u), 5));
};
const fail = code => Object.assign(new Error(code), { code });
export const getAuth = () => ({});
export const onAuthStateChanged = (a, cb) => {
  subs.push(cb);
  setTimeout(() => cb(cur()), 10);
};
export const signInWithEmailAndPassword = async (a, email, pass) => {
  if (A[email]?.pass !== pass) throw fail("auth/invalid-credential");
  set({ uid: A[email].uid, email });
};
export const createUserWithEmailAndPassword = async (a, email, pass) => {
  if (A[email]) throw fail("auth/email-already-in-use");
  A[email] = { uid: "new" + email.slice(0, 5), pass };
  keep();
  set({ uid: A[email].uid, email });
  return { user: cur() };
};
export const signOut = async () => set(null);
export const EmailAuthProvider = { credential: () => ({}) };
export const reauthenticateWithCredential = async () => {};
export const updatePassword = async () => {};
