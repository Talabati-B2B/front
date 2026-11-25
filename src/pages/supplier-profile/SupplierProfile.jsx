import { useMemo, useRef, useState } from "react";
import {
  FiCamera,
  FiCheckCircle,
  FiEye,
  FiFileText,
  FiMail,
  FiMapPin,
  FiPhone,
  FiUser,
} from "react-icons/fi";
import Sidebar from "../../components/Sidebar";
import Topbar from "../../components/Topbar";
import { useProfile } from "../../context/profileContext";
import {
  toViewModel,
  updateProfileDetails,
  uploadProfileAvatar,
} from "../../services/profileService/profile";
import { getApiErrorMessage } from "../../utils/apiError";

const PHONE_PATTERN = /^\+?[0-9\s()-]{7,20}$/;

function Field({
  label,
  name,
  value,
  onChange,
  required = false,
  type = "text",
  dir = "rtl",
  icon: Icon,
  error,
  readOnly = false,
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-[11px] font-semibold text-[#303846]">
        {label}
        {required ? <span className="mr-1 text-[#F97316]">*</span> : null}
      </span>

      <div className="relative">
        {Icon ? (
          <Icon
            aria-hidden="true"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#818894]"
            size={16}
          />
        ) : null}

        <input
          type={type}
          name={name}
          value={value ?? ""}
          onChange={onChange}
          dir={dir}
          readOnly={readOnly}
          className={`h-11 w-full rounded-lg border bg-[#FAFBFC] px-3 text-[12px] text-[#344054] outline-none transition focus:bg-white focus:ring-2 focus:ring-[#1D73C9]/10 ${
            Icon ? "pr-9" : ""
          } ${
            error
              ? "border-[#E25B5B] focus:border-[#E25B5B]"
              : "border-[#E1E5EA] focus:border-[#6EA8DE]"
          } ${readOnly ? "cursor-default text-[#69707D]" : ""}`}
        />
      </div>

      {error ? (
        <span className="mt-1 block text-[10px] text-[#D14343]">{error}</span>
      ) : null}
    </label>
  );
}

function DocumentCard({ document, onView }) {
  const uploaded = document.uploaded;
  return (
    <div className="flex min-h-[72px] items-center gap-3 rounded-lg border border-[#E2E6EB] bg-white px-3 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E8F1FF] text-[#2563A9]">
        <FiFileText size={18} aria-hidden="true" />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] font-bold text-[#253A5B]">
          {document.title}
        </p>
        <p
          className={`mt-1 text-[10px] font-semibold ${
            uploaded ? "text-[#27A35A]" : "text-[#98A0AC]"
          }`}
        >
          {uploaded ? "مرفوع" : "غير مرفوع"}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onView(document)}
        disabled={!document.url}
        aria-label={`عرض ${document.title}`}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#667085] transition-colors hover:bg-[#F2F4F7] hover:text-[#20365A] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <FiEye size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

const EDITABLE = [
  "firstName",
  "lastName",
  "jobTitle",
  "mobile",
  "whatsapp",
  "companyLocation",
  "bio",
  "services",
];

function toForm(profile) {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    jobTitle: profile.jobTitle,
    mobile: profile.mobile,
    whatsapp: profile.whatsapp,
    companyLocation: profile.locationRaw,
    bio: profile.bio,
    services: profile.services,
  };
}

// أسماء حقول السيرفر المقابلة لحقول النموذج (لعرض أخطاء 422 تحت الحقل الصحيح)
const SERVER_FIELD = {
  first_name: "firstName",
  last_name: "lastName",
  job_title: "jobTitle",
  company_location: "companyLocation",
};

export default function SupplierProfile() {
  const { profile, error, reload } = useProfile();

  if (!profile) {
    return (
      <div
        dir="rtl"
        className="flex h-screen items-center justify-center bg-[#F4F5F7] text-[13px] text-[#667085]"
      >
        {error ? (
          <div className="text-center">
            <p className="mb-3 text-[#D14343]">{error}</p>
            <button
              type="button"
              onClick={reload}
              className="rounded-lg bg-[#0B356C] px-4 py-2 text-[12px] font-bold text-white"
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

  return <SupplierProfileForm profile={profile} />;
}

function SupplierProfileForm({ profile }) {
  const { applyServerProfile } = useProfile();
  const [saved, setSaved] = useState(() => toForm(profile));
  const [form, setForm] = useState(() => toForm(profile));
  const [errors, setErrors] = useState({});
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const avatarInputRef = useRef(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const openDocument = (document) => {
    if (document.url) window.open(document.url, "_blank", "noopener,noreferrer");
  };

  const hasChanges = useMemo(
    () => EDITABLE.some((key) => (form[key] ?? "") !== (saved[key] ?? "")),
    [form, saved],
  );

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setSaveMessage("");

    if (errors[name]) {
      setErrors((current) => ({ ...current, [name]: "" }));
    }
  };

  const validate = () => {
    const nextErrors = {};

    if (!form.firstName?.trim()) nextErrors.firstName = "الاسم الأول مطلوب.";
    if (!form.lastName?.trim()) nextErrors.lastName = "اسم العائلة مطلوب.";

    if (!form.mobile?.trim()) {
      nextErrors.mobile = "رقم الهاتف مطلوب.";
    } else if (!PHONE_PATTERN.test(form.mobile.trim())) {
      nextErrors.mobile = "يرجى إدخال رقم هاتف صحيح.";
    }

    if (form.whatsapp?.trim() && !PHONE_PATTERN.test(form.whatsapp.trim())) {
      nextErrors.whatsapp = "يرجى إدخال رقم واتساب صحيح.";
    }

    if (!form.companyLocation?.trim()) nextErrors.companyLocation = "موقع الشركة مطلوب.";

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = () => {
    if (saving || !validate()) {
      setSaveMessage("");
      return;
    }

    const payload = {
      first_name: form.firstName.trim(),
      last_name: form.lastName.trim(),
      job_title: form.jobTitle?.trim() ?? "",
      mobile: form.mobile.trim(),
      whatsapp: form.whatsapp?.trim() ?? "",
      company_location: form.companyLocation.trim(),
      bio: form.bio?.trim() ?? "",
      services: form.services?.trim() ?? "",
    };

    setSaving(true);
    setSaveError("");

    updateProfileDetails(payload)
      .then((response) => {
        applyServerProfile(response);
        const next = toForm(toViewModel(response));
        setSaved(next);
        setForm(next);
        setSaveMessage("تم حفظ التعديلات بنجاح.");
      })
      .catch((requestError) => {
        const serverErrors = requestError?.response?.data?.errors ?? {};
        const mapped = {};

        Object.entries(serverErrors).forEach(([key, messages]) => {
          mapped[SERVER_FIELD[key] ?? key] = [].concat(messages)[0];
        });

        setErrors(mapped);
        setSaveError(getApiErrorMessage(requestError, "تعذّر حفظ التعديلات."));
      })
      .finally(() => setSaving(false));
  };

  const handleCancel = () => {
    setForm(saved);
    setErrors({});
    setSaveMessage("");
    setSaveError("");
  };

  const handleAvatarUpload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setSaveError("يرجى اختيار ملف صورة صالح.");
      return;
    }

    setAvatarUploading(true);
    setSaveError("");
    setSaveMessage("");

    uploadProfileAvatar(file)
      .then((response) => {
        applyServerProfile(response);
        setSaveMessage("تم تحديث الصورة الشخصية.");
      })
      .catch((requestError) => {
        setSaveError(getApiErrorMessage(requestError, "تعذّر رفع الصورة."));
      })
      .finally(() => setAvatarUploading(false));
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F5F7]" dir="rtl">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar
          variant="profile"
          title="ملف الشخصي"
          onProfileSave={handleSave}
          onProfileCancel={handleCancel}
          profileHasChanges={hasChanges && !saving}
        />

        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-[#F4F5F7]">
          <section dir="rtl" className="min-h-full pb-8">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
              aria-label="تغيير صورة الملف الشخصي"
            />

            {/* Profile hero */}
            <div className="mb-5 overflow-hidden border-b border-[#E1E5EA] bg-white">
              <div className="h-[150px] bg-[#15447E] sm:h-[170px]" />

              <div className="mx-auto w-full max-w-[1180px] px-4 sm:px-6">
                <div className="flex flex-col items-center pb-5 sm:flex-row sm:items-end sm:gap-5">
                  <div className="relative -mt-[62px] shrink-0 sm:-mt-[66px]">
                    <div className="flex h-[124px] w-[124px] items-center justify-center overflow-hidden rounded-full border-[5px] border-white bg-[#F97316] text-[46px] font-bold text-white shadow-[0_4px_14px_rgba(15,23,42,0.16)] sm:h-[132px] sm:w-[132px]">
                      {profile.avatarUrl ? (
                        <img
                          src={profile.avatarUrl}
                          alt={profile.fullName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span>{form.firstName?.trim()?.charAt(0) || profile.initial || "م"}</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      aria-label="تغيير الصورة الشخصية"
                      disabled={avatarUploading}
                      className="absolute bottom-1 left-1 flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-white bg-[#0B356C] text-white shadow-md transition-colors hover:bg-[#082A57]"
                    >
                      <FiCamera size={17} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-3 min-w-0 flex-1 text-center sm:mb-2 sm:mt-0 sm:text-right">
                    <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                      <h2 className="max-w-full truncate text-[20px] font-bold text-[#102F59]">
                        {`${form.firstName ?? ""} ${form.lastName ?? ""}`.trim() ||
                          profile.businessName}
                      </h2>

                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#DDF8E8] px-3 py-1.5 text-[10px] font-bold text-[#16834B]">
                        <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                        {profile.statusLabel}
                      </span>
                    </div>

                    <p className="mt-1.5 truncate text-[11px] font-medium text-[#667085]">
                      {profile.businessName}
                    </p>
                    <p className="mt-1 truncate text-[10px] text-[#98A0AC]" dir="ltr">
                      {profile.email}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mx-auto w-full max-w-[1180px] space-y-4 px-4 sm:px-6">
              {saveError ? (
                <div className="rounded-lg border border-[#F2C6C6] bg-[#FFF5F5] px-4 py-3 text-[11px] font-semibold text-[#D14343]">
                  {saveError}
                </div>
              ) : null}

              {saveMessage ? (
                <div className="flex items-center gap-2 rounded-lg border border-[#CDEDD9] bg-[#F0FBF4] px-4 py-3 text-[11px] font-semibold text-[#16834B]">
                  <FiCheckCircle size={16} aria-hidden="true" />
                  {saveMessage}
                </div>
              ) : null}

              {/* Basic information */}
              <article className="rounded-xl border border-[#E2E6EB] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-5">
                <h3 className="mb-4 text-[15px] font-bold text-[#193A67]">
                  المعلومات الأساسية
                </h3>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field
                    label="الاسم الأول"
                    name="firstName"
                    value={form.firstName}
                    onChange={handleChange}
                    required
                    error={errors.firstName}
                  />
                  <Field
                    label="اسم العائلة"
                    name="lastName"
                    value={form.lastName}
                    onChange={handleChange}
                    required
                    error={errors.lastName}
                  />

                  <div className="md:col-span-2">
                    <Field
                      label="المسمى الوظيفي / Position"
                      name="jobTitle"
                      value={form.jobTitle}
                      onChange={handleChange}
                      icon={FiUser}
                    />
                  </div>

                  <Field
                    label="حالة الحساب"
                    name="accountStatus"
                    value={profile.statusLabel}
                    readOnly
                  />
                </div>
              </article>

              {/* Contact */}
              <article className="rounded-xl border border-[#E2E6EB] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-5">
                <h3 className="mb-4 text-[15px] font-bold text-[#193A67]">
                  بيانات التواصل
                </h3>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field
                    label="رقم الهاتف"
                    name="mobile"
                    value={form.mobile}
                    onChange={handleChange}
                    required
                    icon={FiPhone}
                    error={errors.mobile}
                    dir="ltr"
                  />
                  <Field
                    label="رقم الواتساب"
                    name="whatsapp"
                    value={form.whatsapp}
                    onChange={handleChange}
                    icon={FiPhone}
                    error={errors.whatsapp}
                    dir="ltr"
                  />

                  <div className="md:col-span-2">
                    <Field
                      label="البريد الإلكتروني"
                      name="email"
                      type="email"
                      value={profile.email}
                      readOnly
                      icon={FiMail}
                      dir="ltr"
                    />
                  </div>
                </div>
              </article>

              {/* Professional details */}
              <article className="rounded-xl border border-[#E2E6EB] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-5">
                <h3 className="mb-4 text-[15px] font-bold text-[#193A67]">
                  التفاصيل المهنية
                </h3>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field
                    label="اسم الشركة"
                    name="companyName"
                    value={profile.businessName}
                    readOnly
                  />
                  <Field
                    label="نوع النشاط التجاري"
                    name="businessType"
                    value={profile.supplierType}
                    readOnly
                  />

                  <div className="md:col-span-2">
                    <Field
                      label="موقع الشركة"
                      name="companyLocation"
                      value={form.companyLocation}
                      onChange={handleChange}
                      required
                      icon={FiMapPin}
                      error={errors.companyLocation}
                    />
                  </div>
                </div>
              </article>

              {/* Official documents */}
              <article className="rounded-xl border border-[#E2E6EB] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h3 className="text-[15px] font-bold text-[#193A67]">
                    المستندات الرسمية
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {profile.documents.map((document) => (
                    <div key={document.id}>
                      <DocumentCard document={document} onView={openDocument} />
                    </div>
                  ))}
                </div>
              </article>

              {/* About company */}
              <article className="rounded-xl border border-[#E2E6EB] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.03)] sm:p-5">
                <h3 className="mb-4 text-[15px] font-bold text-[#193A67]">
                  نبذة عن الشركة
                </h3>

                <label className="block">
                  <span className="mb-2 block text-[11px] font-semibold text-[#303846]">
                    المعلومات الأساسية
                  </span>
                  <textarea
                    name="bio"
                    value={form.bio ?? ""}
                    onChange={handleChange}
                    rows={4}
                    className="w-full resize-none rounded-lg border border-[#E1E5EA] bg-[#FAFBFC] px-3 py-3 text-[12px] leading-6 text-[#344054] outline-none transition focus:border-[#6EA8DE] focus:bg-white focus:ring-2 focus:ring-[#1D73C9]/10"
                  />
                </label>

                <label className="mt-4 block">
                  <span className="mb-2 block text-[11px] font-semibold text-[#303846]">
                    المنتجات والخدمات الرئيسية
                  </span>
                  <input
                    type="text"
                    name="services"
                    value={form.services ?? ""}
                    onChange={handleChange}
                    className="h-11 w-full rounded-lg border border-[#E1E5EA] bg-[#FAFBFC] px-3 text-[12px] text-[#344054] outline-none transition focus:border-[#6EA8DE] focus:bg-white focus:ring-2 focus:ring-[#1D73C9]/10"
                  />
                </label>
              </article>

              <footer className="flex flex-col gap-3 px-1 pt-4 text-[9px] text-[#9AA0AA] sm:flex-row sm:items-center sm:justify-between">
                <p>© 2026 طلباتي. جميع الحقوق محفوظة</p>
                <div className="flex flex-wrap gap-5">
                  <span>سياسة الخصوصية</span>
                  <span>شروط الخدمة</span>
                  <span>المساعدة والدعم</span>
                </div>
              </footer>
            </div>

          </section>
        </main>
      </div>
    </div>
  );
}
