import { CheckCircle2, CircleAlert, Clock, XCircle } from "lucide-react";

/*
 * تنبيه أعلى صفحة الحساب غير المعتمد (متجر أو مورد).
 *
 *  - قيد المراجعة: يشرح أن المنصة مقفلة حتى يعتمد الأدمن الحساب، ويعرض ما بقي
 *    ناقصاً من الملف (الواتساب والمستندات) ليكمله صاحبه من هذه الصفحة.
 *  - مرفوض: يعرض سبب الرفض كما كتبه الأدمن.
 *  - need_changes: لها شريطها الخاص (مع زر إعادة الإرسال) في الصفحة نفسها.
 */
export default function PendingReviewNotice({ status, profile }) {
  if (status === "rejected") {
    return (
      <section
        dir="rtl"
        className="flex items-start gap-3 rounded-2xl border border-[#F5C2C0] bg-[#FEF3F2] px-5 py-4"
      >
        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#D92D20]" strokeWidth={2} />
        <div>
          <h2 className="text-[14px] font-bold text-[#912018]">تم رفض طلب الانضمام</h2>
          <p className="mt-1 text-[12px] leading-6 text-[#7A271A]">
            {profile?.rejectionReason || "رفضت الإدارة طلب انضمام هذا الحساب."}
          </p>
        </div>
      </section>
    );
  }

  if (status !== "under_review" && status !== "pending") {
    return null;
  }

  const documents = profile?.documents ?? [];
  const checklist = [
    { label: "رقم الواتساب", done: Boolean(profile?.whatsapp) },
    ...documents.map((document) => ({ label: document.title, done: document.uploaded })),
  ];
  const missing = checklist.filter((item) => !item.done).length;

  return (
    <section
      dir="rtl"
      className="rounded-2xl border border-[#BFD4EE] bg-[#F3F8FE] px-5 py-4"
    >
      <div className="flex items-start gap-3">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#2E6BB0]" strokeWidth={2} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[14px] font-bold text-[#123E70]">حسابك قيد مراجعة الإدارة</h2>
          <p className="mt-1 text-[12px] leading-6 text-[#3D5675]">
            لن تتمكن من استخدام المنصة حتى تتحقق الإدارة من مستنداتك وتعتمد حسابك.
            {missing > 0
              ? " أكمل البيانات الناقصة أدناه لتسريع المراجعة."
              : " ملفك مكتمل، وسنبلغك فور اعتماده."}
          </p>

          <ul className="mt-3 flex flex-wrap gap-2">
            {checklist.map((item) => (
              <li
                key={item.label}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                  item.done ? "bg-[#E3F6EA] text-[#1E7A44]" : "bg-[#FFF1E6] text-[#A6480F]"
                }`}
              >
                {item.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                ) : (
                  <CircleAlert className="h-3.5 w-3.5" strokeWidth={2.2} />
                )}
                {item.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
