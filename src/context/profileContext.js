import { createContext, useContext } from "react";

// بيانات الملف الشخصي الحقيقية للمستخدم الحالي (من /api/user/profile).
// قيمتها: { profile, error, reload, applyServerProfile }
export const ProfileContext = createContext({
  profile: null,
  error: "",
  reload: () => Promise.resolve(),
  applyServerProfile: () => {},
});

export function useProfile() {
  return useContext(ProfileContext);
}
