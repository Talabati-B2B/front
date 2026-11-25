import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import Swal from "sweetalert2";

import { FiArrowRight, FiCheck, FiX, FiUser } from "react-icons/fi";

import {
  approveAccount,
  rejectAccount,
} from "../../services/admin/accountApproval";
import { getApiErrorMessage } from "../../utils/apiError";

/*
 * تفاصيل حساب حقيقي. الصف يصل من صفحة المستخدمين عبر state التنقل
 * (بيانات السيرفر نفسها)، ولو فُتح الرابط مباشرة نعيد الأدمن للقائمة.
 */
export default function AdminUserDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const row = location.state?.user ?? null;

  const [user, setUser] = useState(
    row
      ? {
          id: row.id,
          name: row.name,
          ownerName: row.ownerName,
          type: row.accountType,
          status: row.status,
          email: row.email,
          phone: row.phone,
          createdAt: row.joinDate || "—",
          region: row.region,
          activity: row.activityType,
          documentUrl: row.documentUrl,
        }
      : null,
  );

  if (!user) {
    return (
      <div className="p-6 text-center">
        المستخدم غير موجود.{" "}
        <button
          type="button"
          className="font-bold text-[#062454] underline"
          onClick={() => navigate("/admin/users")}
        >
          العودة للمستخدمين
        </button>
      </div>
    );
  }

  const handleApprove = async () => {
    try {
      await approveAccount(user.id);
      setUser((current) => ({ ...current, status: "مقبول" }));
    } catch (error) {
      Swal.fire({ icon: "error", text: getApiErrorMessage(error) });
    }
  };

  const handleReject = async () => {
    const { value, isConfirmed } = await Swal.fire({
      title: "سبب الرفض",
      input: "textarea",
      inputValidator: (text) => (!text?.trim() ? "اكتب سبب الرفض" : undefined),
      showCancelButton: true,
      confirmButtonText: "رفض",
      cancelButtonText: "إلغاء",
    });

    if (!isConfirmed) return;

    try {
      await rejectAccount(user.id, value.trim());
      setUser((current) => ({ ...current, status: "مرفوض" }));
    } catch (error) {
      Swal.fire({ icon: "error", text: getApiErrorMessage(error) });
    }
  };

  return (
    <section dir="rtl" className="min-h-full bg-[#F7F8FA] p-6">
      <div className="mx-auto max-w-[1100px] space-y-5">
        {/* Back */}

        <button
          onClick={() => navigate("/admin/users")}
          className="flex items-center gap-2 text-sm font-bold text-[#062454]"
        >
          <FiArrowRight />
          العودة للمستخدمين
        </button>

        {/* Header */}

        <div className="rounded-2xl bg-white p-6 border">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#062454] text-white">
              <FiUser size={30} />
            </div>

            <div>
              <h1 className="text-xl font-bold text-[#062454]">{user.name}</h1>

              <p className="text-sm text-gray-500">{user.type}</p>

              <span className="mt-2 inline-block rounded-full bg-gray-100 px-3 py-1 text-xs">
                {user.status}
              </span>
            </div>
          </div>
        </div>

        {/* Information */}

        <div className="grid gap-4 md:grid-cols-2">
          <Info title="البريد الإلكتروني" value={user.email} />

          <Info title="رقم الهاتف" value={user.phone} />

          <Info title="تاريخ التسجيل" value={user.createdAt} />

          <Info title="نوع الحساب" value={user.type} />

          <Info title="صاحب الحساب" value={user.ownerName || "—"} />

          <Info title="الموقع" value={user.region} />

          <Info title="نوع النشاط" value={user.activity} />

          {user.documentUrl ? (
            <a
              href={user.documentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border bg-white p-4 font-semibold text-[#1D73C9] hover:underline"
            >
              عرض السجل التجاري
            </a>
          ) : null}
        </div>

        {/* Actions */}

        {(user.status === "قيد المراجعة" || user.status === "تحتاج تعديلات") && (
          <div className="flex gap-3 rounded-xl bg-white p-5 border">
            <button
              onClick={handleApprove}
              className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-3 text-white font-bold"
            >
              <FiCheck />
              قبول الطلب
            </button>

            <button
              onClick={handleReject}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-white font-bold"
            >
              <FiX />
              رفض الطلب
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function Info({ title, value }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="text-xs text-gray-500">{title}</p>

      <p className="mt-2 font-semibold text-[#062454]">{value}</p>
    </div>
  );
}
