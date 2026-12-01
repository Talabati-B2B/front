import axios from "axios";
import { clearSession, getToken } from "./session";

// الباك إند يرجّع Access-Control-Allow-Origin بعنوانه هو بدل عنوان الطالب،
// فالنداء المباشر من المتصفح يسقط بـ CORS. في التطوير نترك baseURL فارغاً
// لتمرّ الطلبات عبر بروكسي Vite (انظر vite.config.js) فتصبح من نفس الأصل.
// يُلغى هذا الالتفاف حين تُضبط إعدادات CORS على السيرفر.
const baseURL = import.meta.env.DEV ? "" : import.meta.env.VITE_API_URL;

export const api = axios.create({
  baseURL,
  headers: {
    Accept: "application/json",
  },
});
// ارسال التوكنز تلقائيا مع كل  طلب
// توكن هذا التبويب تحديداً، لا آخر توكن سُجّل في أي تبويب (انظر session.js)
api.interceptors.request.use((config) => {
  const token = getToken();

  if (token) {
    config.headers = {
      ...config.headers,
      Authorization: `Bearer ${token}`,
    };
  }
  return config;
});
// لو التوكن انتهى
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearSession();
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);
