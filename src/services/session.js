/*
 * جلسة الدخول لكل تبويب على حدة.
 *
 * كانت الجلسة في localStorage فقط، وهو مشترك بين كل تبويبات المتصفح (والتبويبات
 * الخفية مشتركة فيما بينها أيضاً). فإن سجّلت دخول المورد في تبويب، استُبدل توكن
 * الأدمن في التبويب الآخر: واجهته تبقى واجهة أدمن لكن طلباته تذهب بتوكن المورد،
 * فيرى إشعارات المورد وتتخربط البيانات.
 *
 * الآن: كل تبويب يقرأ ويكتب جلسته في sessionStorage (خاص بالتبويب). وتبقى نسخة
 * في localStorage فقط ليرث أي تبويب جديد آخر جلسة دخول (فلا يُطلب الدخول مجدداً).
 */

const TOKEN_KEY = "token";
const USER_KEY = "user";

function read(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function write(storage, key, value) {
  try {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  } catch {
    // تخزين محظور (وضع خاص صارم) — تبقى الجلسة في الذاكرة فقط
  }
}

function parseUser(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** جلسة هذا التبويب، وإن كان تبويباً جديداً يرث آخر جلسة من localStorage. */
export function readSession() {
  let token = read(sessionStorage, TOKEN_KEY);
  let user = parseUser(read(sessionStorage, USER_KEY));

  if (!token || !user) {
    token = read(localStorage, TOKEN_KEY);
    user = parseUser(read(localStorage, USER_KEY));

    if (token && user) {
      // تثبيت الجلسة الموروثة على هذا التبويب فلا يغيّرها دخول تبويب آخر
      write(sessionStorage, TOKEN_KEY, token);
      write(sessionStorage, USER_KEY, JSON.stringify(user));
    }
  }

  return token && user ? { token, user } : { token: null, user: null };
}

export function getToken() {
  return read(sessionStorage, TOKEN_KEY);
}

export function getStoredUser() {
  return parseUser(read(sessionStorage, USER_KEY));
}

export function saveSession(token, user) {
  const serialized = JSON.stringify(user);
  write(sessionStorage, TOKEN_KEY, token);
  write(sessionStorage, USER_KEY, serialized);
  write(localStorage, TOKEN_KEY, token);
  write(localStorage, USER_KEY, serialized);
}

export function saveUser(user) {
  const serialized = JSON.stringify(user);
  write(sessionStorage, USER_KEY, serialized);
  // النسخة المشتركة تُحدَّث فقط إن كانت لنفس الجلسة (لا نكتب فوق دخول تبويب آخر)
  if (read(localStorage, TOKEN_KEY) === getToken()) {
    write(localStorage, USER_KEY, serialized);
  }
}

export function clearSession() {
  const token = getToken();
  write(sessionStorage, TOKEN_KEY, null);
  write(sessionStorage, USER_KEY, null);
  // لا نمسح دخول تبويب آخر بحساب مختلف
  if (!token || read(localStorage, TOKEN_KEY) === token) {
    write(localStorage, TOKEN_KEY, null);
    write(localStorage, USER_KEY, null);
  }
}

export function currentRole() {
  return getStoredUser()?.role ?? null;
}
