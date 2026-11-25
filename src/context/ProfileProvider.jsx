import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "./AuthContext";
import { ProfileContext } from "./profileContext";
import { fetchUserProfile, toViewModel } from "../services/profileService/profile";
import { getApiErrorMessage } from "../utils/apiError";

/*
 * مصدر واحد لاسم الحساب وصورته وبياناته في كل الشاشات (الشريط العلوي، القائمة
 * الجانبية، صفحات الملف الشخصي) بدل البيانات الوهمية.
 */
export function ProfileProvider({ children }) {
  const { isAuthenticated } = useAuth();

  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  const reload = useCallback(
    () =>
      fetchUserProfile()
        .then((payload) => {
          setProfile(toViewModel(payload));
          setError("");
        })
        .catch((requestError) => {
          setError(getApiErrorMessage(requestError, "تعذّر تحميل الملف الشخصي."));
        }),
    [],
  );

  useEffect(() => {
    if (isAuthenticated) {
      reload();
    }
  }, [isAuthenticated, reload]);

  // رد التعديل من السيرفر يحمل نفس شكل العرض، فنحدّث الحالة بلا طلب إضافي
  const applyServerProfile = useCallback((payload) => {
    setProfile(toViewModel(payload));
  }, []);

  const value = useMemo(
    () => ({
      // عند الخروج لا نعرض بيانات حساب سابق
      profile: isAuthenticated ? profile : null,
      error,
      reload,
      applyServerProfile,
    }),
    [isAuthenticated, profile, error, reload, applyServerProfile],
  );

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}
