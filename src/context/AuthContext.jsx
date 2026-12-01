import {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";

import { getMe, logout as logoutRequest } from "../services/authService";
import {
  clearSession as clearStoredSession,
  readSession,
  saveSession,
  saveUser,
} from "../services/session";
import { normalizeUser } from "../utils/authNormalize";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  // جلسة هذا التبويب تُقرأ مرة واحدة عند الإقلاع (انظر services/session.js)
  const [session] = useState(readSession);
  const [user, setUser] = useState(session.user);
  const [token, setToken] = useState(session.token);
  const loading = false;

  // Login
  const loginUser = (userData, userToken) => {
    saveSession(userToken, userData);

    setUser(userData);
    setToken(userToken);
  };

  /*
   * إعادة قراءة المستخدم من السيرفر.
   *
   * النسخة المخزّنة محلياً لقطة من لحظة تسجيل الدخول: لو وافق الأدمن على
   * الحساب بعدها تبقى الحالة قديمة ويظل صاحبه عالقاً في شاشة الانتظار حتى
   * يخرج ويدخل. /api/user هو مصدر الحقيقة للحالة والدور وبيانات النشاط.
   */
  const refreshUser = useCallback(async () => {
    const fresh = normalizeUser(await getMe());

    if (fresh) {
      saveUser(fresh);
      setUser(fresh);
    }

    return fresh;
  }, []);

  const clearSession = () => {
    clearStoredSession();
    setUser(null);
    setToken(null);
  };

  // Logout
  const logout = async () => {
    try {
      await logoutRequest();
    } catch {
      // حتى لو فشل إبطال التوكن على السيرفر، ننهي الجلسة محلياً
    }

    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role: user?.role ?? null,
        status: user?.status ?? null,
        isAuthenticated: !!user,
        loginUser,
        refreshUser,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- الخطاف جزء من واجهة السياق نفسه
export const useAuth = () => useContext(AuthContext);
