import { useEffect, useState } from "react";
import {
  FiUser,
  FiMail,
  FiPhone,
  FiShield,
  FiCalendar,
  FiEdit3,
  FiSave,
  FiX,
  FiCheckCircle,
} from "react-icons/fi";

import {
  fetchAccountProfile,
  saveAccountProfile,
} from "../../services/profileService/accountProfile";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../utils/apiError";

const ADMIN_PERMISSIONS = [
  { id: 1, title: "مراجعة واعتماد الحسابات" },
  { id: 2, title: "إدارة المنتجات" },
  { id: 3, title: "إدارة التصنيفات وأنواع المتاجر" },
  { id: 4, title: "إدارة وحدات القياس" },
];

const dateFormatter = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "2-digit",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function toForm(profile) {
  return {
    firstName: profile?.firstName ?? "",
    lastName: profile?.lastName ?? "",
    email: profile?.email ?? "",
    mobile: profile?.mobile ?? "",
  };
}

export default function AdminProfile() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState(toForm(null));

  // بيانات الأدمن الحقيقية من الحساب المسجّل
  useEffect(() => {
    let active = true;

    fetchAccountProfile()
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setFormData(toForm(data));
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      });

    return () => {
      active = false;
    };
  }, []);

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = async () => {
    setError("");

    try {
      const next = await saveAccountProfile({
        ...profile,
        ...formData,
      });

      setProfile(next);
      setFormData(toForm(next));
      setEditMode(false);
      setSaved(true);
      refreshUser().catch(() => {});

      setTimeout(() => {
        setSaved(false);
      }, 2500);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleCancel = () => {
    setFormData(toForm(profile));
    setEditMode(false);
  };

  if (!profile) {
    return (
      <section dir="rtl" className="min-h-full bg-[#F7F8FA] px-5 py-6">
        <div className="mx-auto max-w-[1200px] rounded-2xl border border-[#E5E7EB] bg-white p-6 text-sm text-gray-500">
          {error || "جاري تحميل بيانات الحساب..."}
        </div>
      </section>
    );
  }

  return (
    <section dir="rtl" className="min-h-full bg-[#F7F8FA] px-5 py-6">
      <div className="mx-auto max-w-[1200px] space-y-5">
        {/* Header */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#062454] text-white">
                <FiUser size={38} />
              </div>

              <div>
                <h1 className="text-[22px] font-bold text-[#062454]">
                  {profile.ownerName || profile.email}
                </h1>

                <p className="mt-1 text-sm text-[#7A818D]">{profile.roleLabel}</p>

                <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                  <FiCheckCircle size={14} />
                  {profile.status}
                </span>
              </div>
            </div>

            {!editMode ? (
              <button
                onClick={() => setEditMode(true)}
                className="flex items-center gap-2 rounded-lg bg-[#FF7A1A] px-5 py-2.5 text-sm font-bold text-white"
              >
                <FiEdit3 />
                تعديل البيانات
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={handleSave}
                  className="flex items-center gap-2 rounded-lg bg-[#062454] px-5 py-2.5 text-sm font-bold text-white"
                >
                  <FiSave />
                  حفظ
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
          <div className="rounded-lg bg-red-50 p-3 text-center text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        {saved && (
          <div className="rounded-lg bg-green-100 p-3 text-center text-sm font-semibold text-green-700">
            تم حفظ البيانات بنجاح
          </div>
        )}

        {/* Account Info */}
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
              value={formData.email}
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
          </div>
        </div>

        {/* Permissions */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-bold text-[#062454]">
            <FiShield />
            صلاحيات الإدارة
          </h2>

          <div className="grid gap-3 md:grid-cols-2">
            {ADMIN_PERMISSIONS.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFBFC] p-4"
              >
                <span className="text-sm font-semibold text-[#374151]">
                  {item.title}
                </span>

                <span className="rounded-full bg-green-100 px-3 py-1 text-xs text-green-700">
                  مفعلة
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Last Login */}
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#062454]">
            <FiCalendar />
            تاريخ إنشاء الحساب
          </h2>

          <p className="mt-3 text-sm text-gray-600">{formatDate(profile.createdAt)}</p>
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
