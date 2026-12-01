import { api } from "../api";

// حالات الحساب كما يخزّنها الباك إند (عمود users.status).
export const ACCOUNT_STATUS = Object.freeze({
  UNDER_REVIEW: "under_review",
  NEED_CHANGES: "need_changes",
  APPROVED: "approved",
  REJECTED: "rejected",
});

// لكل حالة مسار عرض مستقل في لوحة الأدمن.
const STATUS_ENDPOINTS = Object.freeze({
  [ACCOUNT_STATUS.UNDER_REVIEW]: "/api/admin/under-review-accounts",
  [ACCOUNT_STATUS.NEED_CHANGES]: "/api/admin/need-changes-accounts",
  [ACCOUNT_STATUS.APPROVED]: "/api/admin/approved-accounts",
  [ACCOUNT_STATUS.REJECTED]: "/api/admin/rejected-accounts",
});

// المورد والمتجر جدولان مختلفان بأسماء أعمدة مختلفة، فنوحّدهما بشكل واحد
// تستهلكه الواجهة دون أن تعرف أيّ نوع حساب تعرض.
function normalizeAccount(user, status) {
  const role = user?.roles?.[0]?.name ?? (user?.supplier ? "supplier" : "store");
  const isSupplier = role === "supplier";
  const profile = (isSupplier ? user?.supplier : user?.store) ?? null;

  const ownerName = [user?.first_name, user?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return {
    id: user.id,
    role,
    accountType: isSupplier ? "مورد" : "متجر",
    // اسم النشاط هو ما يهم الأدمن، ويبقى اسم صاحب الحساب بديلاً احتياطياً
    name: profile?.company_name || profile?.store_name || ownerName || "—",
    ownerName,
    email: user?.email ?? "",
    phone: user?.mobile || user?.phone || "",
    location: profile?.company_location || profile?.store_location || "",
    // نوع المتجر للمتاجر، وتصنيفات البضاعة للموردين
    businessType: isSupplier
      ? (profile?.categories ?? []).map((category) => category.name).join("، ")
      : profile?.store_type?.name ?? "",
    submittedAt: user?.created_at ?? null,
    status,
    // صورة الحساب كما رفعها صاحبه من ملفه، ظاهرة للأدمن قبل الاعتماد وبعده
    avatarUrl: user?.avatar_url ?? null,
    whatsapp: user?.whatsapp ?? "",
    idNumber: user?.ID_number ?? "",
    documentUrl: profile?.commercial_register_url ?? null,
    // المستندات التي يتحقق منها الأدمن قبل الاعتماد (روابط موقّعة مؤقتة)
    documents: [
      {
        id: "personal_identity",
        title: "الهوية الشخصية",
        url: user?.personal_identity_url ?? null,
        // نتيجة الفحص الآلي: { status: verified|unchecked, name_on_card, reason, checked_at }
        verification: user?.personal_identity ? user?.id_verification ?? null : null,
      },
      {
        id: "commercial_register",
        title: "السجل التجاري",
        url: profile?.commercial_register_url ?? null,
      },
    ],
    needChangesReason: profile?.need_changes_reasons ?? null,
    rejectionReason: profile?.rejected_reasons ?? null,
    // الحقول التي طُلب تعديلها آخر مرة: { key: note|null }
    needChangesFields: user?.need_changes_fields ?? null,
    // كل حقل يراجعه الأدمن على حدة (المفاتيح تطابق User::REVIEWABLE_FIELDS)
    reviewFields: [
      { key: "full_name", label: "الاسم الكامل", value: ownerName },
      { key: "mobile", label: "رقم الجوال", value: user?.mobile, ltr: true },
      { key: "ID_number", label: "رقم الهوية", value: user?.ID_number, ltr: true },
      { key: "whatsapp", label: "رقم الواتساب", value: user?.whatsapp, ltr: true },
      {
        key: "business_name",
        label: isSupplier ? "اسم الشركة" : "اسم المتجر",
        value: profile?.company_name || profile?.store_name,
      },
      {
        key: "business_location",
        label: isSupplier ? "موقع الشركة" : "موقع المتجر",
        value: profile?.company_location || profile?.store_location,
      },
      {
        key: "business_type",
        label: isSupplier ? "تصنيف البضاعة" : "نوع المتجر",
        value: isSupplier
          ? (profile?.categories ?? []).map((category) => category.name).join("، ")
          : profile?.store_type?.name,
      },
      {
        key: "personal_identity",
        label: "صورة الهوية الشخصية",
        document: true,
        url: user?.personal_identity_url ?? null,
        verification: user?.personal_identity ? user?.id_verification ?? null : null,
      },
      {
        key: "commercial_register",
        label: "السجل التجاري",
        document: true,
        url: profile?.commercial_register_url ?? null,
      },
    ],
  };
}

/**
 * جلب كل طلبات الانضمام بحالاتها الأربع في نداء واحد من منظور الواجهة.
 * الباك إند يفصلها في أربعة مسارات، فنجمعها هنا ونرتّبها بالأحدث.
 */
export async function fetchApprovalAccounts() {
  const entries = Object.entries(STATUS_ENDPOINTS);

  const responses = await Promise.all(
    entries.map(([, endpoint]) => api.get(endpoint)),
  );

  return responses
    .flatMap((response, index) => {
      const status = entries[index][0];
      const rows = response.data?.data ?? [];

      return rows.map((user) => normalizeAccount(user, status));
    })
    .sort((a, b) => new Date(b.submittedAt ?? 0) - new Date(a.submittedAt ?? 0));
}

export function approveAccount(accountId) {
  return api.post(`/api/admin/accounts/${accountId}/approve`);
}

// السيرفر يشترط سبباً نصياً في الرفض وطلب التعديلات (required|max:500).
export function rejectAccount(accountId, reason) {
  return api.post(`/api/admin/accounts/${accountId}/reject`, {
    rejected_reasons: reason,
  });
}

/**
 * طلب تعديلات: إما ملاحظة نصية فقط (reason)، أو حقول محددة { key: note|null }
 * فيعدّلها صاحب الحساب وحدها وتبقى بقية بياناته مقفلة.
 */
export function requestAccountChanges(accountId, reason, fields = null) {
  const body = {};
  if (reason) body.need_changes_reasons = reason;
  if (fields && Object.keys(fields).length > 0) body.fields = fields;

  return api.post(`/api/admin/accounts/${accountId}/need-changes`, body);
}
