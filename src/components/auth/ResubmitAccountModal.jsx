import { useEffect, useState } from "react";
import { FiAlertCircle, FiLock, FiUploadCloud, FiX } from "react-icons/fi";

import { api } from "../../services/api";
import { fetchBusinessTypes } from "../../services/lookups";
import { getApiErrorMessage } from "../../utils/apiError";

/*
 * إعادة إرسال الحساب للمراجعة بعد أن طلبت الإدارة تعديلات.
 * السيرفر: PUT /api/user/profile/update (multipart، فنرسل POST مع _method=PUT
 * لأن PHP لا يقرأ ملفات PUT).
 *
 * إن حدّد الأدمن حقولاً بعينها (user.need_changes_fields = { key: note|null })
 * فهي وحدها قابلة للتعديل وتُرسل، وتبقى البقية مقفلة للعرض فقط. السيرفر يطبّق
 * نفس القاعدة فيتجاهل أي حقل غير مطلوب. بدون تحديد: النموذج كاملاً كالسابق.
 */

const DOCUMENTS = [
  { key: "personal_identity", label: "الهوية الشخصية", accept: ".pdf,.jpg,.jpeg,.png,.webp", hint: "PDF/JPG/PNG/WEBP" },
  { key: "commercial_register", label: "السجل التجاري", accept: ".pdf,.jpg,.jpeg,.png", hint: "PDF/JPG/PNG" },
];

export default function ResubmitAccountModal({ role, onClose, onSubmitted }) {
  const isSupplier = role === "supplier";

  const [form, setForm] = useState(null);
  const [requested, setRequested] = useState(null); // null = كل الحقول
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
        const fields = user.need_changes_fields;

        setOptions(rows);
        setRequested(fields && Object.keys(fields).length > 0 ? fields : null);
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
          hasDocument: {
            personal_identity: Boolean(user.personal_identity),
            commercial_register: Boolean(business.commercial_register),
          },
        });
      })
      .catch((err) => active && setError(getApiErrorMessage(err)));

    return () => {
      active = false;
    };
  }, [role, isSupplier]);

  const isEditable = (key) => !requested || key in requested;
  const noteFor = (key) => requested?.[key] ?? null;
  // false = مقفل، "highlight" = مطلوب تعديله تحديداً، true = النموذج الكامل
  const mode = (key) => (!isEditable(key) ? false : requested ? "highlight" : true);

  const update = (field) => (event) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const pickFile = (field) => (event) =>
    setFiles((current) => ({ ...current, [field]: event.target.files?.[0] ?? null }));

  const submit = async (event) => {
    event.preventDefault();

    const missingDocument = DOCUMENTS.find((doc) => isEditable(doc.key) && !files[doc.key]);
    if (missingDocument) {
      setError(`ارفع ملف ${missingDocument.label} الجديد.`);
      return;
    }

    const body = new FormData();
    body.append("_method", "PUT");

    const add = (key, entries) => {
      if (isEditable(key)) entries.forEach(([name, value]) => body.append(name, value));
    };

    add("full_name", [["first_name", form.first_name], ["last_name", form.last_name]]);
    add("mobile", [["mobile", form.mobile]]);
    add("ID_number", [["ID_number", form.ID_number]]);
    add("whatsapp", [["whatsapp", form.whatsapp]]);
    add("business_name", [[isSupplier ? "company_name" : "store_name", form.name]]);
    add("business_location", [[isSupplier ? "company_location" : "store_location", form.location]]);
    add("business_type", [[isSupplier ? "category_id" : "store_type_id", form.type_id]]);
    DOCUMENTS.forEach((doc) => add(doc.key, [[doc.key, files[doc.key]]]));
    // الهاتف الإضافي ليس ضمن ما يراجعه الأدمن، فيُرسل فقط في النموذج الكامل
    if (!requested && form.phone) body.append("phone", form.phone);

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

  const requestedCount = requested ? Object.keys(requested).length : 0;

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
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EEF0F3] px-6 py-4">
          <div>
            <h2 className="text-[16px] font-bold text-[#062454]">تعديل البيانات وإعادة الإرسال</h2>
            <p className="mt-1 text-[12px] text-[#667085]">
              {requested
                ? `طلبت الإدارة تعديل ${requestedCount === 1 ? "حقل واحد" : `${requestedCount} حقول`} فقط. بقية بياناتك مقفلة ومعتمدة.`
                : "حدّث بياناتك ثم أعد إرسالها للمراجعة."}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="text-[#667085]">
            <FiX size={18} />
          </button>
        </div>

        {!form ? (
          <p className="py-10 text-center text-[12px] text-[#667085]">{error || "جاري التحميل..."}</p>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {form.reason ? (
                <div className="mb-4 flex gap-2 rounded-lg border border-[#F2C8AD] bg-[#FFF8F3] px-3 py-2.5 text-[12px] leading-6 text-[#8A4318]">
                  <FiAlertCircle size={15} className="mt-1 shrink-0" />
                  <p className="whitespace-pre-line">
                    <span className="font-semibold">ملاحظة الإدارة: </span>
                    {form.reason}
                  </p>
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField label="الاسم الأول" fieldKey="full_name" value={form.first_name} onChange={update("first_name")} editable={mode("full_name")} note={noteFor("full_name")} />
                <TextField label="اسم العائلة" value={form.last_name} onChange={update("last_name")} editable={mode("full_name")} />
                <TextField label="رقم الجوال" ltr value={form.mobile} onChange={update("mobile")} editable={mode("mobile")} note={noteFor("mobile")} />
                <TextField label="رقم الهوية" ltr value={form.ID_number} onChange={update("ID_number")} editable={mode("ID_number")} note={noteFor("ID_number")} />
                <TextField label="رقم الواتساب" ltr value={form.whatsapp} onChange={update("whatsapp")} editable={mode("whatsapp")} note={noteFor("whatsapp")} />
                {!requested ? (
                  <TextField label="هاتف إضافي (اختياري)" ltr optional value={form.phone} onChange={update("phone")} editable />
                ) : null}
                <TextField label={isSupplier ? "اسم الشركة" : "اسم المتجر"} value={form.name} onChange={update("name")} editable={mode("business_name")} note={noteFor("business_name")} />
                <TextField label={isSupplier ? "موقع الشركة" : "موقع المتجر"} value={form.location} onChange={update("location")} editable={mode("business_location")} note={noteFor("business_location")} />

                <Field label={isSupplier ? "تصنيف البضاعة" : "نوع المتجر"} editable={mode("business_type")} note={noteFor("business_type")}>
                  <select
                    required={isEditable("business_type")}
                    disabled={!isEditable("business_type")}
                    className={inputClass(mode("business_type"))}
                    value={form.type_id}
                    onChange={update("type_id")}
                  >
                    <option value="">اختر</option>
                    {options.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {DOCUMENTS.map((doc) => {
                  const editable = isEditable(doc.key);
                  const picked = files[doc.key];

                  return (
                    <Field key={doc.key} label={`${doc.label} (${doc.hint})`} editable={editable} note={noteFor(doc.key)}>
                      {editable ? (
                        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#F2762E] bg-[#FFF8F3] px-3 text-[12px] text-[#8A4318] transition hover:bg-[#FFF1E6]">
                          <FiUploadCloud size={16} className="shrink-0" />
                          <span className="truncate">{picked ? picked.name : "اختر الملف الجديد"}</span>
                          <input type="file" accept={doc.accept} onChange={pickFile(doc.key)} className="sr-only" />
                        </label>
                      ) : (
                        <div className="flex h-11 items-center gap-2 rounded-lg border border-[#E4E7EC] bg-[#F5F6F8] px-3 text-[12px] text-[#667085]">
                          <FiLock size={13} className="shrink-0" />
                          {form.hasDocument[doc.key] ? "مرفوع ومعتمد" : "غير مرفوع"}
                        </div>
                      )}
                    </Field>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#EEF0F3] px-6 py-4">
              {error ? (
                <p className="mb-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[12px] font-semibold text-[#B42318]">{error}</p>
              ) : null}

              <div className="flex gap-2">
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
            </div>
          </>
        )}
      </form>
    </div>
  );
}

function inputClass(editable) {
  if (!editable) {
    return "h-10 w-full cursor-not-allowed rounded-lg border border-[#E4E7EC] bg-[#F5F6F8] px-3 text-[12px] text-[#667085] outline-none";
  }

  return editable === "highlight"
    ? "h-10 w-full rounded-lg border border-[#F2762E] bg-white px-3 text-[12px] text-[#344054] outline-none focus:ring-2 focus:ring-[#F2762E]/15"
    : "h-10 w-full rounded-lg border border-[#D9DCE2] bg-white px-3 text-[12px] text-[#344054] outline-none focus:border-[#6EA8DE]";
}

function Field({ label, editable, note, children }) {
  return (
    <div className="block">
      <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#303846]">
        {label}
        {editable === false ? <FiLock size={11} className="text-[#98A2B3]" aria-label="مقفل" /> : null}
      </span>
      {children}
      {note ? <p className="mt-1 text-[11px] leading-5 text-[#C2581A]">⚠ {note}</p> : null}
    </div>
  );
}

function TextField({ label, value, onChange, editable, note, ltr, optional }) {
  return (
    <Field label={label} editable={editable} note={note}>
      <input
        required={editable && !optional}
        readOnly={!editable}
        tabIndex={editable ? undefined : -1}
        dir={ltr ? "ltr" : undefined}
        className={inputClass(editable)}
        value={value}
        onChange={onChange}
      />
    </Field>
  );
}
