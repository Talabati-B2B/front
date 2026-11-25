import { api } from "../api";

/*
 * بيانات الملف الشخصي الحقيقية للمستخدم الحالي (مورد / متجر / أدمن).
 *
 * المصدر: GET /api/user/profile -> { data: { user, role, current_status } }
 * الحفظ:  PUT /api/user/profile/details  (لا يغيّر حالة الحساب)
 * الصورة: POST /api/user/profile/avatar  (multipart)
 *
 * نحوّل الرد لشكل مسطّح واحد تقرؤه صفحات الملف الشخصي الثلاث، بدل
 * البيانات الوهمية التي كانت تظهر نفس الاسم لكل الحسابات.
 */

const STATUS_LABELS = {
  pending: "قيد المراجعة",
  under_review: "قيد المراجعة",
  need_changes: "تحتاج تعديلات",
  approved: "فعال",
  rejected: "مرفوض",
};

const ROLE_LABELS = {
  admin: "مدير النظام",
  supplier: "مورد",
  store: "متجر",
};

function fileNameFrom(path) {
  return path ? String(path).split("/").pop() : "";
}

export function toAccountProfile(payload) {
  const data = payload?.data ?? {};
  const user = data.user ?? {};
  const role = data.role ?? user.roles?.[0]?.name ?? null;
  const status = data.current_status ?? user.status ?? null;

  const isSupplier = role === "supplier";
  const isStore = role === "store";
  const business = (isSupplier ? user.supplier : isStore ? user.store : null) ?? {};

  const firstName = user.first_name ?? "";
  const lastName = user.last_name ?? "";

  const businessType = isSupplier
    ? (business.categories ?? []).map((category) => category.name).join("، ")
    : business.store_type?.name ?? "";

  const statusLabel = STATUS_LABELS[status] ?? status ?? "";

  const officialDocuments = [];

  if (business.commercial_register) {
    officialDocuments.push({
      id: "commercial_register",
      name: "السجل التجاري",
      fileName: fileNameFrom(business.commercial_register),
      url: business.commercial_register_url ?? null,
      status: "مرفوع",
    });
  }

  if (user.personal_identity) {
    officialDocuments.push({
      id: "personal_identity",
      name: "الهوية الشخصية",
      fileName: fileNameFrom(user.personal_identity),
      url: null,
      status: "مرفوع",
    });
  }

  return {
    id: user.id ?? null,
    role,
    roleLabel: ROLE_LABELS[role] ?? role ?? "",
    rawStatus: status,
    status: statusLabel,
    accountStatus: isSupplier
      ? `مورد - ${statusLabel}`
      : isStore
        ? `متجر - ${statusLabel}`
        : statusLabel,

    firstName,
    lastName,
    ownerName: `${firstName} ${lastName}`.trim(),
    email: user.email ?? "",
    mobile: user.mobile ?? "",
    whatsapp: user.whatsapp ?? "",
    phone: user.phone ?? "",
    idNumber: user.ID_number ?? "",
    jobTitle: user.job_title ?? "",
    country: "دولة فلسطين",
    avatarSrc: user.avatar_url ?? "",
    createdAt: user.created_at ?? null,
    lastLoginAt: user.updated_at ?? null,

    // المورد
    companyName: isSupplier ? business.company_name ?? "" : "",
    companyLocation: isSupplier ? business.company_location ?? "" : "",

    // المتجر
    storeName: isStore ? business.store_name ?? "" : "",
    address: isStore ? business.store_location ?? "" : "",

    businessType,
    bio: business.bio ?? "",
    services: business.services ?? "",
    needChangesReason: business.need_changes_reasons ?? null,
    rejectionReason: business.rejected_reasons ?? null,

    officialDocuments,
  };
}

export async function fetchAccountProfile() {
  const res = await api.get("/api/user/profile");
  return toAccountProfile(res.data);
}

// الحقول القابلة للتعديل فقط؛ البريد واسم النشاط والوثائق تبقى معتمدة من الإدارة.
export async function saveAccountProfile(profile) {
  const body = {
    first_name: profile.firstName?.trim(),
    last_name: profile.lastName?.trim(),
    mobile: profile.mobile?.trim(),
    whatsapp: profile.whatsapp?.trim() || null,
    job_title: profile.jobTitle?.trim() || null,
  };

  if (profile.role === "supplier") {
    body.company_location = profile.companyLocation?.trim();
    body.bio = profile.bio?.trim() || null;
    body.services = profile.services?.trim() || null;
  } else if (profile.role === "store") {
    body.store_location = profile.address?.trim();
    body.bio = profile.bio?.trim() || null;
    body.services = profile.services?.trim() || null;
  } else {
    body.phone = profile.phone?.trim() || null;
  }

  const res = await api.put("/api/user/profile/details", body);
  return toAccountProfile(res.data);
}

export async function uploadAccountAvatar(file) {
  const formData = new FormData();
  formData.append("avatar", file);

  const res = await api.post("/api/user/profile/avatar", formData);
  return toAccountProfile(res.data);
}
