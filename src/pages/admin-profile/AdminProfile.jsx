import { useRef, useState } from "react";
import {
  FiUser,
  FiMail,
  FiPhone,
  FiCamera,
  FiCalendar,
  FiEdit3,
  FiSave,
  FiX,
  FiCheckCircle,
} from "react-icons/fi";

import { useProfile } from "../../context/profileContext";
import {
  toViewModel,
  updateProfileDetails,
  uploadProfileAvatar,
} from "../../services/profileService/profile";
import { getApiErrorMessage } from "../../utils/apiError";

function toForm(profile) {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    mobile: profile.mobile,
    phone: profile.phone,
  };
}

export default function AdminProfile() {
  const { profile, error, reload } = useProfile();

  if (!profile) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-gray-500">
        {error ? (
          <div className="text-center">
            <p className="mb-3 text-red-600">{error}</p>
            <button
              type="button"
              onClick={reload}
              className="rounded-lg bg-[#062454] px-4 py-2 text-sm font-bold text-white"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : (
          "جارٍ تحميل الملف الشخصي..."
        )}
      </div>
    );
  }

  return <AdminProfileView profile={profile} />;
}

function AdminProfileView({ profile }) {
  const { applyServerProfile } = useProfile();
  const [editMode, setEditMode] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [formData, setFormData] = useState(() => toForm(profile));
  const avatarInputRef = useRef(null);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setError("الاسم الأول واسم العائلة مطلوبان.");
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      first_name: formData.firstName.trim(),
      last_name: formData.lastName.trim(),
      phone: formData.phone.trim(),
    };
    // الجوال حقل مطلوب فريد؛ لا نرسله فارغاً حتى لا يفشل التحقق
    if (formData.mobile.trim()) payload.mobile = formData.mobile.trim();

    updateProfileDetails(payload)
      .then((response) => {
        applyServerProfile(response);
        setFormData(toForm(toViewModel(response)));
        setEditMode(false);
        setMessage("تم حفظ البيانات بنجاح");
      })
      .catch((requestError) => {
        setError(getApiErrorMessage(requestError, "تعذّر حفظ البيانات."));
      })
      .finally(() => setSaving(false));
  };

  const handleCancel = () => {
    setFormData(toForm(profile));
    setError("");
    setEditMode(false);
  };

  const handleAvatar = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setAvatarUploading(true);
    setError("");

    uploadProfileAvatar(file)
      .then((response) => {
        applyServerProfile(response);
        setMessage("تم تحديث الصورة الشخصية.");
      })
      .catch((requestError) => {
        setError(getApiErrorMessage(requestError, "تعذّر رفع الصورة."));
      })
      .finally(() => setAvatarUploading(false));
  };

  return (
    <section dir="rtl" className="min-h-full bg-[#F7F8FA] px-5 py-6">
      <div className="mx-auto max-w-[1200px] space-y-5">
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-[#062454] text-white">
                  {profile.avatarUrl ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <FiUser size={38} />
                  )}
                </div>

                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatar}
                  aria-label="تغيير صورة الملف الشخصي"
                />
                <button
                  type="button"
                  disabled={avatarUploading}
                  onClick={() => avatarInputRef.current?.click()}
                  aria-label="تغيير الصورة الشخصية"
                  className="absolute bottom-0 left-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#FF7A1A] text-white disabled:opacity-60"
                >
                  <FiCamera size={14} />
                </button>
              </div>

              <div>
                <h1 className="text-[22px] font-bold text-[#062454]">
                  {profile.fullName}
                </h1>

                <p className="mt-1 text-sm text-[#7A818D]">{profile.roleLabel}</p>

                <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                  <FiCheckCircle size={14} />
                  {profile.statusLabel}
                </span>
              </div>
            </div>

            {!editMode ? (
              <button
                onClick={() => {
                  setMessage("");
                  setEditMode(true);
                }}
                className="flex items-center gap-2 rounded-lg bg-[#FF7A1A] px-5 py-2.5 text-sm font-bold text-white"
              >
                <FiEdit3 />
                تعديل البيانات
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-[#062454] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                >
                  <FiSave />
                  {saving ? "جارٍ الحفظ..." : "حفظ"}
                </button>

                <button
                  onClick={handleCancel}
                  className="flex items-center gap-2 rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-bold text-gray-600"
                >
                  <FiX />
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 p-3 text-center text-sm font-semibold text-red-600">
            {error}
          </div>
        )}

        {message && (
          <div className="rounded-lg bg-green-100 p-3 text-center text-sm font-semibold text-green-700">
            {message}
          </div>
        )}

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="mb-5 text-lg font-bold text-[#062454]">
            معلومات الحساب
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="الاسم الأول"
              icon={<FiUser />}
              value={formData.firstName}
              disabled={!editMode}
              onChange={(v) => handleChange("firstName", v)}
            />

            <Input
              label="اسم العائلة"
              icon={<FiUser />}
              value={formData.lastName}
              disabled={!editMode}
              onChange={(v) => handleChange("lastName", v)}
            />

            <Input
              label="البريد الإلكتروني"
              icon={<FiMail />}
              value={profile.email}
              disabled
              onChange={() => {}}
            />

            <Input
              label="رقم الجوال"
              icon={<FiPhone />}
              value={formData.mobile}
              disabled={!editMode}
              onChange={(v) => handleChange("mobile", v)}
            />

            <Input
              label="رقم الهاتف"
              icon={<FiPhone />}
              value={formData.phone}
              disabled={!editMode}
              onChange={(v) => handleChange("phone", v)}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#062454]">
            <FiCalendar />
            تاريخ إنشاء الحساب
          </h2>

          <p className="mt-3 text-sm text-gray-600">{profile.submissionDate}</p>
        </div>
      </div>
    </section>
  );
}

function Input({ label, icon, value, disabled, onChange }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-[#374151]">
        {label}
      </label>

      <div className="flex items-center gap-2 rounded-lg border border-[#D9DCE2] bg-white px-3">
        <span className="text-[#7A818D]">{icon}</span>

        <input
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 w-full bg-transparent text-sm outline-none disabled:text-gray-500"
        />
      </div>
    </div>
  );
}
