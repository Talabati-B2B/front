import { useEffect, useState } from "react";
import { FiX } from "react-icons/fi";

import { api } from "../../services/api";
import { fetchBusinessTypes } from "../../services/lookups";
import { getApiErrorMessage } from "../../utils/apiError";

/*
 * إعادة إرسال الحساب للمراجعة بعد أن طلبت الإدارة تعديلات.
 * السيرفر: PUT /api/user/profile/update (multipart، فنرسل POST مع _method=PUT
 * لأن PHP لا يقرأ ملفات PUT). يشترط الواتساب والهوية الشخصية، ومع need_changes
 * البيانات الأساسية وبيانات النشاط والسجل التجاري من جديد.
 */
export default function ResubmitAccountModal({ role, onClose, onSubmitted }) {
  const isSupplier = role === "supplier";

  const [form, setForm] = useState(null);
  const [options, setOptions] = useState([]);
  const [files, setFiles] = useState({ personal_identity: null, commercial_register: null });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([api.get("/api/user/profile"), fetchBusinessTypes(role)])
      .then(([res, rows]) => {
        if (!active) return;
        const user = res.data?.data?.user ?? {};
        const business = (isSupplier ? user.supplier : user.store) ?? {};

        setOptions(rows);
        setForm({
          first_name: user.first_name ?? "",
          last_name: user.last_name ?? "",
          mobile: user.mobile ?? "",
          ID_number: user.ID_number ?? "",
          whatsapp: user.whatsapp ?? "",
          phone: user.phone ?? "",
          name: (isSupplier ? business.company_name : business.store_name) ?? "",
          location: (isSupplier ? business.company_location : business.store_location) ?? "",
          type_id: String(
            (isSupplier ? business.categories?.[0]?.id : business.store_type_id) ?? "",
          ),
          reason: business.need_changes_reasons ?? "",
        });
      })
      .catch((err) => active && setError(getApiErrorMessage(err)));

    return () => {
      active = false;
    };
  }, [role, isSupplier]);

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const pickFile = (field) => (event) =>
    setFiles((current) => ({ ...current, [field]: event.target.files?.[0] ?? null }));

  const submit = async (event) => {
    event.preventDefault();

    if (!files.personal_identity || !files.commercial_register) {
      setError("ارفع صورة الهوية الشخصية والسجل التجاري.");
      return;
    }

    const body = new FormData();
    body.append("_method", "PUT");
    body.append("first_name", form.first_name);
    body.append("last_name", form.last_name);
    body.append("mobile", form.mobile);
    body.append("ID_number", form.ID_number);
    body.append("whatsapp", form.whatsapp);
    if (form.phone) body.append("phone", form.phone);
    body.append(isSupplier ? "company_name" : "store_name", form.name);
    body.append(isSupplier ? "company_location" : "store_location", form.location);
    body.append(isSupplier ? "category_id" : "store_type_id", form.type_id);
    body.append("personal_identity", files.personal_identity);
    body.append("commercial_register", files.commercial_register);

    setSubmitting(true);
    setError("");

    try {
      await api.post("/api/user/profile/update", body);
      onSubmitted?.();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const input =
    "h-10 w-full rounded-lg border border-[#D9DCE2] bg-white px-3 text-[12px] text-[#344054] outline-none focus:border-[#6EA8DE]";

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4"
      onMouseDown={onClose}
      role="presentation"
    >
      <form
        dir="rtl"
        onSubmit={submit}
        onMouseDown={(event) => event.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[16px] font-bold text-[#062454]">تعديل البيانات وإعادة الإرسال</h2>
            {form?.reason ? (
              <p className="mt-1 text-[12px] leading-6 text-[#8A4318]">ملاحظة الإدارة: {form.reason}</p>
            ) : null}
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="text-[#667085]">
            <FiX size={18} />
          </button>
        </div>

        {!form ? (
          <p className="py-8 text-center text-[12px] text-[#667085]">{error || "جاري التحميل..."}</p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="الاسم الأول"><input required className={input} value={form.first_name} onChange={update("first_name")} /></Field>
              <Field label="اسم العائلة"><input required className={input} value={form.last_name} onChange={update("last_name")} /></Field>
              <Field label="رقم الجوال"><input required dir="ltr" className={input} value={form.mobile} onChange={update("mobile")} /></Field>
              <Field label="رقم الهوية"><input required dir="ltr" className={input} value={form.ID_number} onChange={update("ID_number")} /></Field>
              <Field label="رقم الواتساب"><input required dir="ltr" className={input} value={form.whatsapp} onChange={update("whatsapp")} /></Field>
              <Field label="هاتف إضافي (اختياري)"><input dir="ltr" className={input} value={form.phone} onChange={update("phone")} /></Field>
              <Field label={isSupplier ? "اسم الشركة" : "اسم المتجر"}><input required className={input} value={form.name} onChange={update("name")} /></Field>
              <Field label={isSupplier ? "موقع الشركة" : "موقع المتجر"}><input required className={input} value={form.location} onChange={update("location")} /></Field>
              <Field label={isSupplier ? "تصنيف البضاعة" : "نوع المتجر"}>
                <select required className={input} value={form.type_id} onChange={update("type_id")}>
                  <option value="">اختر</option>
                  {options.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </Field>
              <div />
              <Field label="الهوية الشخصية (PDF/JPG/PNG)">
                <input required type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={pickFile("personal_identity")} className="text-[11px]" />
              </Field>
              <Field label="السجل التجاري (PDF/JPG/PNG)">
                <input required type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={pickFile("commercial_register")} className="text-[11px]" />
              </Field>
            </div>

            {error ? (
              <p className="mt-4 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[12px] font-semibold text-[#B42318]">{error}</p>
            ) : null}

            <div className="mt-5 flex gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="h-10 flex-1 rounded-lg bg-[#F2762E] text-[13px] font-bold text-white disabled:opacity-60"
              >
                {submitting ? "جاري الإرسال..." : "إرسال للمراجعة"}
              </button>
              <button type="button" onClick={onClose} className="h-10 rounded-lg border border-[#D9DCE2] px-5 text-[13px] text-[#667085]">
                إلغاء
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-[#303846]">{label}</span>
      {children}
    </label>
  );
}
