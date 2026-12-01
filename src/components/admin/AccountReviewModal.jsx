import { useState } from "react";
import {
  FiAlertCircle,
  FiCheck,
  FiCheckCircle,
  FiEdit3,
  FiExternalLink,
  FiLoader,
  FiMail,
  FiRotateCcw,
  FiShoppingBag,
  FiUserCheck,
  FiX,
  FiXCircle,
} from "react-icons/fi";
import { ACCOUNT_STATUS } from "../../services/admin/accountApproval";

/*
 * مراجعة حساب حقلاً حقلاً: الأدمن يعلّم كل حقل "صحيح" أو "يحتاج تعديل" مع ملاحظة
 * اختيارية، ثم إما يقبل الحساب أو يرسل الحقول المعلّمة فقط لصاحبه. صاحب الحساب
 * يرى تلك الحقول وحدها قابلة للتعديل وتبقى البقية مقفلة.
 */

const STATUS_LABELS = {
  [ACCOUNT_STATUS.UNDER_REVIEW]: ["قيد المراجعة", "bg-[#FFF3E8] text-[#D96919]"],
  [ACCOUNT_STATUS.NEED_CHANGES]: ["بانتظار تعديلات صاحب الحساب", "bg-[#EEF3FA] text-[#40577B]"],
  [ACCOUNT_STATUS.APPROVED]: ["مقبول", "bg-[#EAF8EF] text-[#15803D]"],
  [ACCOUNT_STATUS.REJECTED]: ["مرفوض", "bg-[#FDECEC] text-[#C93C3C]"],
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function Avatar({ account }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EEF3FA] text-[#40577B]">
      {account.avatarUrl && !failed ? (
        <img
          src={account.avatarUrl}
          alt={account.ownerName || account.name}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : account.role === "supplier" ? (
        <FiUserCheck size={22} aria-hidden="true" />
      ) : (
        <FiShoppingBag size={22} aria-hidden="true" />
      )}
    </span>
  );
}

function IdVerificationNote({ verification }) {
  if (verification?.status === "verified") {
    return (
      <p className="mt-1 text-[10px] leading-5 text-[#1E7A44]">
        ✓ فُحصت آلياً: الرقم مطابق للحساب
        {verification.name_on_card ? ` — الاسم على البطاقة: ${verification.name_on_card}` : ""}
      </p>
    );
  }

  return (
    <p className="mt-1 text-[10px] leading-5 text-[#A6480F]">
      لم تُفحص آلياً — تحقق منها يدوياً
      {verification?.reason ? ` (${verification.reason})` : ""}
    </p>
  );
}

function FieldRow({ field, decision, note, readOnly, wasRequested, onDecide, onNote }) {
  const flagged = decision === "change";
  const ok = decision === "ok";

  return (
    <li
      className={`rounded-xl border p-3 transition ${
        flagged
          ? "border-[#F2C8AD] bg-[#FFF8F3]"
          : ok
            ? "border-[#CFE7D7] bg-[#F7FCF8]"
            : "border-[#EEF0F3] bg-white"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#8A8D95]">{field.label}</span>
            {wasRequested ? (
              <span className="rounded-full bg-[#EEF3FA] px-2 py-0.5 text-[10px] font-semibold text-[#40577B]">
                عُدّل بعد طلبك
              </span>
            ) : null}
          </div>

          {field.document ? (
            <div className="mt-1.5">
              {field.url ? (
                <a
                  href={field.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DDE1E7] bg-white px-3 text-[11px] font-semibold text-[#40577B] transition hover:bg-[#EEF3FA]"
                >
                  <FiExternalLink size={13} aria-hidden="true" />
                  عرض الملف
                </a>
              ) : (
                <span className="rounded-full bg-[#FFF1E6] px-2.5 py-1 text-[10px] font-semibold text-[#A6480F]">
                  لم يُرفع بعد
                </span>
              )}
              {field.url && field.key === "personal_identity" ? (
                <IdVerificationNote verification={field.verification} />
              ) : null}
            </div>
          ) : (
            <p
              className="mt-1 break-words text-[13px] font-semibold text-[#191C1D]"
              dir={field.ltr ? "ltr" : undefined}
              style={field.ltr ? { textAlign: "right" } : undefined}
            >
              {field.value || "—"}
            </p>
          )}
        </div>

        {readOnly ? (
          flagged ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE9DA] px-2.5 py-1 text-[10px] font-semibold text-[#C2581A]">
              <FiEdit3 size={11} aria-hidden="true" /> مطلوب تعديله
            </span>
          ) : null
        ) : (
          <div className="flex shrink-0 overflow-hidden rounded-lg border border-[#DDE1E7] text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => onDecide(ok ? null : "ok")}
              aria-pressed={ok}
              className={`inline-flex h-8 items-center gap-1 px-3 transition ${
                ok ? "bg-[#15803D] text-white" : "bg-white text-[#15803D] hover:bg-[#EAF8EF]"
              }`}
            >
              <FiCheck size={13} aria-hidden="true" /> صحيح
            </button>
            <button
              type="button"
              onClick={() => onDecide(flagged ? null : "change")}
              aria-pressed={flagged}
              className={`inline-flex h-8 items-center gap-1 border-r border-[#DDE1E7] px-3 transition ${
                flagged ? "bg-[#F2762E] text-white" : "bg-white text-[#C2581A] hover:bg-[#FFF3E8]"
              }`}
            >
              <FiEdit3 size={13} aria-hidden="true" /> يحتاج تعديل
            </button>
          </div>
        )}
      </div>

      {flagged && !readOnly ? (
        <input
          type="text"
          value={note}
          onChange={(event) => onNote(event.target.value)}
          maxLength={300}
          placeholder="ملاحظة لصاحب الحساب (اختياري) — مثال: الصورة غير واضحة"
          className="mt-2.5 h-9 w-full rounded-lg border border-[#F2C8AD] bg-white px-3 text-[12px] text-[#333842] outline-none focus:border-[#F2762E] focus:ring-2 focus:ring-[#F2762E]/10"
        />
      ) : null}

      {flagged && readOnly && note ? (
        <p className="mt-2 text-[11px] leading-5 text-[#8A4318]">ملاحظتك: {note}</p>
      ) : null}
    </li>
  );
}

export default function AccountReviewModal({
  account,
  busy,
  onClose,
  onApprove,
  onReject,
  onRequestChanges,
}) {
  const isWaitingOnOwner = account.status === ACCOUNT_STATUS.NEED_CHANGES;
  const previouslyRequested = account.needChangesFields ?? {};
  // حساب أعاد الإرسال بعد طلب تعديلات: نُبرز الحقول التي طُلبت منه
  const isResubmission =
    account.status === ACCOUNT_STATUS.UNDER_REVIEW && Object.keys(previouslyRequested).length > 0;

  // { key: { decision: "ok"|"change"|null, note } }
  const [review, setReview] = useState(() =>
    isWaitingOnOwner
      ? Object.fromEntries(
          Object.entries(previouslyRequested).map(([key, note]) => [
            key,
            { decision: "change", note: note ?? "" },
          ]),
        )
      : {},
  );
  const [generalNote, setGeneralNote] = useState("");

  const fields = account.reviewFields ?? [];
  const flaggedKeys = fields.filter((field) => review[field.key]?.decision === "change").map((f) => f.key);
  const reviewedCount = fields.filter((field) => review[field.key]?.decision).length;
  const [statusLabel, statusClass] = STATUS_LABELS[account.status] ?? [account.status, "bg-[#F1F3F5] text-[#5F6368]"];

  const setDecision = (key, decision) =>
    setReview((current) => ({ ...current, [key]: { note: current[key]?.note ?? "", decision } }));
  const setNote = (key, note) =>
    setReview((current) => ({ ...current, [key]: { ...current[key], note } }));
  const markAllOk = () =>
    setReview(Object.fromEntries(fields.map((field) => [field.key, { decision: "ok", note: "" }])));

  const changesPayload = Object.fromEntries(
    flaggedKeys.map((key) => [key, review[key]?.note?.trim() || null]),
  );

  const canAct = !busy && !isWaitingOnOwner;
  const hasFlags = flaggedKeys.length > 0;
  // لا قبول وفي المراجعة الحالية حقل معلّم بأنه يحتاج تعديل
  const blocksApproval = hasFlags && !isWaitingOnOwner;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#00163B]/45 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-review-title"
        dir="rtl"
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* الرأس */}
        <div className="flex items-start gap-3 border-b border-[#EEF0F3] px-5 py-4">
          <Avatar account={account} />
          <div className="min-w-0 flex-1">
            <h2 id="account-review-title" className="truncate text-[16px] font-bold text-[#00163B]">
              {account.name}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-[#8A8D95]" dir="ltr">
              <FiMail size={12} aria-hidden="true" />
              {account.email}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-semibold">
              <span className="rounded-full bg-[#EAF7F8] px-2.5 py-1 text-[#0B7890]">{account.accountType}</span>
              <span className={`rounded-full px-2.5 py-1 ${statusClass}`}>{statusLabel}</span>
              <span className="text-[#8A8D95]">
                #{String(account.id).padStart(4, "0")} · قُدّم {formatDate(account.submittedAt)}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#747780] transition hover:bg-[#F4F6F9] hover:text-[#00163B]"
            aria-label="إغلاق"
          >
            <FiX size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {isWaitingOnOwner ? (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#D7DFEA] bg-[#F7F9FC] px-3.5 py-3 text-[12px] leading-6 text-[#40577B]">
              <FiAlertCircle size={16} className="mt-1 shrink-0" aria-hidden="true" />
              <div>
                طلبت تعديلات وما زال صاحب الحساب لم يُعِد الإرسال. الحقول المعلّمة أدناه هي ما يستطيع تعديله.
                {account.needChangesReason ? (
                  <p className="mt-1 whitespace-pre-line text-[11px] text-[#5C6B82]">{account.needChangesReason}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {isResubmission ? (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#CFE0F5] bg-[#F3F8FE] px-3.5 py-3 text-[12px] leading-6 text-[#2B5A8C]">
              <FiRotateCcw size={16} className="mt-1 shrink-0" aria-hidden="true" />
              أعاد صاحب الحساب الإرسال بعد طلب التعديل. الحقول المعلّمة بـ «عُدّل بعد طلبك» هي التي تغيّرت — راجعها أولاً.
            </div>
          ) : null}

          {account.status === ACCOUNT_STATUS.REJECTED && account.rejectionReason ? (
            <div className="mb-4 rounded-xl border border-[#F2D1D1] bg-[#FDECEC] px-3.5 py-3 text-[12px] leading-6 text-[#333842]">
              <span className="font-semibold text-[#C93C3C]">سبب الرفض: </span>
              {account.rejectionReason}
            </div>
          ) : null}

          {!isWaitingOnOwner ? (
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-[12px] font-semibold text-[#00163B]">
                راجع كل حقل
                <span className="mr-2 text-[11px] font-normal text-[#8A8D95]">
                  ({reviewedCount}/{fields.length} تمت مراجعتها)
                </span>
              </p>
              <button
                type="button"
                onClick={markAllOk}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#CFE7D7] bg-[#F4FBF6] px-3 text-[11px] font-semibold text-[#15803D] transition hover:bg-[#EAF8EF]"
              >
                <FiCheckCircle size={13} aria-hidden="true" /> الكل صحيح
              </button>
            </div>
          ) : null}

          <ul className="space-y-2">
            {fields.map((field) => (
              <FieldRow
                key={field.key}
                field={field}
                decision={review[field.key]?.decision ?? null}
                note={review[field.key]?.note ?? ""}
                readOnly={isWaitingOnOwner}
                wasRequested={isResubmission && field.key in previouslyRequested}
                onDecide={(decision) => setDecision(field.key, decision)}
                onNote={(note) => setNote(field.key, note)}
              />
            ))}
          </ul>

          {hasFlags && !isWaitingOnOwner ? (
            <label className="mt-4 block text-[12px] font-semibold text-[#333842]">
              ملاحظة عامة (اختياري)
              <textarea
                value={generalNote}
                onChange={(event) => setGeneralNote(event.target.value)}
                rows={2}
                maxLength={500}
                placeholder="أي توضيح إضافي لصاحب الحساب..."
                className="mt-1.5 w-full resize-none rounded-xl border border-[#DDE1E7] p-3 text-[12px] leading-6 outline-none focus:border-[#40577B] focus:ring-2 focus:ring-[#40577B]/10"
              />
            </label>
          ) : null}

          <p className="mt-3 text-[10px] leading-5 text-[#8A8D95]">
            روابط الملفات مؤقتة (30 دقيقة). إن انتهت، حدّث الصفحة.
          </p>
        </div>

        {/* الإجراءات */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#EEF0F3] bg-[#FAFBFC] px-5 py-3.5">
          <button
            type="button"
            onClick={onReject}
            disabled={busy || account.status === ACCOUNT_STATUS.REJECTED}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#F2D1D1] bg-white px-3.5 text-[12px] font-semibold text-[#C93C3C] transition hover:bg-[#FDECEC] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FiXCircle size={14} aria-hidden="true" /> رفض
          </button>

          <div className="mr-auto flex flex-wrap items-center gap-2">
            {!isWaitingOnOwner ? (
              <button
                type="button"
                onClick={() => onRequestChanges(changesPayload, generalNote.trim())}
                disabled={!canAct || !hasFlags}
                title={hasFlags ? undefined : "علّم حقلاً واحداً على الأقل بـ «يحتاج تعديل»"}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#F2762E] px-4 text-[12px] font-bold text-white transition hover:bg-[#DC6826] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <FiEdit3 size={14} aria-hidden="true" />
                طلب تعديل {hasFlags ? `(${flaggedKeys.length})` : ""}
              </button>
            ) : null}

            <button
              type="button"
              onClick={onApprove}
              disabled={busy || blocksApproval || account.status === ACCOUNT_STATUS.APPROVED}
              title={blocksApproval ? "يوجد حقول معلّمة بأنها تحتاج تعديل" : undefined}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#00163B] px-4 text-[12px] font-bold text-white transition hover:bg-[#062454] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? (
                <FiLoader size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <FiCheckCircle size={14} aria-hidden="true" />
              )}
              قبول الحساب
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
