import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiClipboard,
  FiEdit3,
  FiLoader,
  FiRefreshCw,
  FiRotateCcw,
  FiSearch,
  FiShoppingBag,
  FiUserCheck,
  FiUsers,
  FiXCircle,
} from "react-icons/fi";
import {
  ACCOUNT_STATUS,
  approveAccount,
  fetchApprovalAccounts,
  rejectAccount,
  requestAccountChanges,
} from "../../services/admin/accountApproval";
import AccountReviewModal from "../../components/admin/AccountReviewModal";
import { getApiErrorMessage } from "../../utils/apiError";

const PAGE_SIZE = 8;

const LOAD_ERROR_FALLBACK = "تعذّر تحميل طلبات الانضمام";

const statusLabels = {
  [ACCOUNT_STATUS.UNDER_REVIEW]: "قيد المراجعة",
  [ACCOUNT_STATUS.NEED_CHANGES]: "بانتظار التعديل",
  [ACCOUNT_STATUS.APPROVED]: "مقبول",
  [ACCOUNT_STATUS.REJECTED]: "مرفوض",
};

const statusStyles = {
  [ACCOUNT_STATUS.UNDER_REVIEW]: "bg-[#FFF3E8] text-[#D96919]",
  [ACCOUNT_STATUS.NEED_CHANGES]: "bg-[#EEF3FA] text-[#40577B]",
  [ACCOUNT_STATUS.APPROVED]: "bg-[#EAF8EF] text-[#15803D]",
  [ACCOUNT_STATUS.REJECTED]: "bg-[#FDECEC] text-[#C93C3C]",
};

const accountTypeStyles = {
  مورد: "bg-[#EAF7F8] text-[#0B7890]",
  متجر: "bg-[#FFF2E8] text-[#D96919]",
};

// تبويبات الحالة: "قيد المراجعة" أولاً لأنه ما يحتاج إجراء من الأدمن
const STATUS_TABS = [
  { value: ACCOUNT_STATUS.UNDER_REVIEW, label: "تحتاج مراجعتك", icon: FiClipboard },
  { value: ACCOUNT_STATUS.NEED_CHANGES, label: "بانتظار التعديل", icon: FiEdit3 },
  { value: ACCOUNT_STATUS.APPROVED, label: "مقبولة", icon: FiCheckCircle },
  { value: ACCOUNT_STATUS.REJECTED, label: "مرفوضة", icon: FiXCircle },
  { value: "all", label: "الكل", icon: FiUsers },
];

const REJECT_DIALOG = {
  title: "تأكيد رفض الحساب",
  description: 'سيتم تحديث حالة الحساب إلى "مرفوض" وإشعار صاحبه بالسبب.',
};

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${statusStyles[status] ?? "bg-[#F1F3F5] text-[#5F6368]"}`}
    >
      {statusLabels[status] ?? status}
    </span>
  );
}

function AccountTypeBadge({ type }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold ${accountTypeStyles[type] ?? "bg-[#F1F3F5] text-[#5F6368]"}`}
    >
      {type}
    </span>
  );
}

// صورة الحساب كما رفعها صاحبه (حتى قبل الاعتماد)، وإلا أيقونة نوع الحساب
function AccountAvatar({ account }) {
  const [failed, setFailed] = useState(false);

  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EEF3FA] text-[#40577B]">
      {account.avatarUrl && !failed ? (
        <img
          src={account.avatarUrl}
          alt={account.ownerName || account.name}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : account.accountType === "مورد" ? (
        <FiUserCheck size={16} aria-hidden="true" />
      ) : (
        <FiShoppingBag size={16} aria-hidden="true" />
      )}
    </span>
  );
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("ar", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

// حساب أعاد الإرسال بعد طلب تعديلات (ما زالت الحقول المطلوبة محفوظة عليه)
const isResubmitted = (account) =>
  account.status === ACCOUNT_STATUS.UNDER_REVIEW &&
  Object.keys(account.needChangesFields ?? {}).length > 0;

export default function AdminAccountReview() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [accounts, setAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [busyAccountId, setBusyAccountId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("الكل");
  const [statusTab, setStatusTab] = useState(ACCOUNT_STATUS.UNDER_REVIEW);
  const [currentPage, setCurrentPage] = useState(1);
  const [reviewAccountId, setReviewAccountId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [reasonText, setReasonText] = useState("");

  // ?account=ID يفتح مراجعة حساب مباشرة (من صفحة المستخدمين أو من إشعار)
  const linkedAccountId = searchParams.get("account");

  useEffect(() => {
    let active = true;

    fetchApprovalAccounts()
      .then((rows) => {
        if (active) setAccounts(rows);
      })
      .catch((error) => {
        if (active) setLoadError(getApiErrorMessage(error, LOAD_ERROR_FALLBACK));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const loadAccounts = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");

    try {
      setAccounts(await fetchApprovalAccounts());
    } catch (error) {
      setLoadError(getApiErrorMessage(error, LOAD_ERROR_FALLBACK));
    } finally {
      setIsLoading(false);
    }
  }, []);

  // الحساب المفتوح يُقرأ من القائمة دائماً فيبقى محدّثاً بعد إعادة التحميل
  const openId = reviewAccountId ?? linkedAccountId;
  const reviewAccount = openId
    ? accounts.find((account) => String(account.id) === String(openId)) ?? null
    : null;

  const openReview = (account) => setReviewAccountId(account.id);

  const closeReview = () => {
    setReviewAccountId(null);
    if (linkedAccountId) {
      const next = new URLSearchParams(searchParams);
      next.delete("account");
      setSearchParams(next, { replace: true });
    }
  };

  const countByStatus = useMemo(() => {
    const counts = { all: accounts.length };
    accounts.forEach((account) => {
      counts[account.status] = (counts[account.status] ?? 0) + 1;
    });
    return counts;
  }, [accounts]);

  const stats = useMemo(() => {
    const underReview = accounts.filter((a) => a.status === ACCOUNT_STATUS.UNDER_REVIEW);

    return [
      {
        label: "بانتظار مراجعتك",
        value: underReview.length,
        icon: FiClipboard,
        iconClass: "bg-[#FFF3E8] text-[#D96919]",
      },
      {
        label: "أعادوا الإرسال بعد التعديل",
        value: underReview.filter(isResubmitted).length,
        icon: FiRotateCcw,
        iconClass: "bg-[#EEF3FA] text-[#40577B]",
      },
      {
        label: "بانتظار تعديل أصحابها",
        value: countByStatus[ACCOUNT_STATUS.NEED_CHANGES] ?? 0,
        icon: FiEdit3,
        iconClass: "bg-[#F3F0FF] text-[#6D5BD0]",
      },
      {
        label: "حسابات مقبولة",
        value: countByStatus[ACCOUNT_STATUS.APPROVED] ?? 0,
        icon: FiCheckCircle,
        iconClass: "bg-[#EAF8EF] text-[#15803D]",
      },
    ];
  }, [accounts, countByStatus]);

  const filteredAccounts = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    const rows = accounts.filter((account) => {
      const matchesSearch =
        !normalizedSearch ||
        account.name.toLowerCase().includes(normalizedSearch) ||
        account.ownerName.toLowerCase().includes(normalizedSearch) ||
        account.email.toLowerCase().includes(normalizedSearch) ||
        account.phone.includes(normalizedSearch);
      const matchesType = typeFilter === "الكل" || account.accountType === typeFilter;
      const matchesStatus = statusTab === "all" || account.status === statusTab;

      return matchesSearch && matchesType && matchesStatus;
    });

    // في "تحتاج مراجعتك": الأقدم أولاً (من ينتظر أطول)، والمعاد إرساله في المقدمة
    if (statusTab === ACCOUNT_STATUS.UNDER_REVIEW) {
      return [...rows].sort(
        (a, b) =>
          Number(isResubmitted(b)) - Number(isResubmitted(a)) ||
          new Date(a.submittedAt ?? 0) - new Date(b.submittedAt ?? 0),
      );
    }

    return rows;
  }, [accounts, searchTerm, statusTab, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * PAGE_SIZE;
  const visibleAccounts = filteredAccounts.slice(startIndex, startIndex + PAGE_SIZE);

  // كل إجراء يعيد تحميل القوائم من السيرفر لأن الحساب ينتقل بين مسارات الحالة
  const runAccountAction = async (accountId, action, failureMessage, successMessage) => {
    setBusyAccountId(accountId);
    setActionError("");
    setActionNotice("");

    try {
      await action();
      await loadAccounts();
      closeReview();
      setActionNotice(successMessage);

      return true;
    } catch (error) {
      setActionError(getApiErrorMessage(error, failureMessage));

      return false;
    } finally {
      setBusyAccountId(null);
    }
  };

  const handleApprove = (account) =>
    runAccountAction(
      account.id,
      () => approveAccount(account.id),
      "تعذّر قبول الحساب",
      `تم قبول حساب «${account.name}».`,
    );

  const handleRequestChanges = (account, fields, note) =>
    runAccountAction(
      account.id,
      () => requestAccountChanges(account.id, note, fields),
      "تعذّر إرسال طلب التعديلات",
      `أُرسل طلب تعديل ${Object.keys(fields).length} حقل إلى «${account.name}».`,
    );

  const openRejectDialog = (account) => {
    setRejectTarget(account);
    setReasonText(account.rejectionReason ?? "");
  };

  const closeRejectDialog = () => {
    setRejectTarget(null);
    setReasonText("");
  };

  const confirmReject = async () => {
    const reason = reasonText.trim();
    if (!rejectTarget || !reason) return;

    const succeeded = await runAccountAction(
      rejectTarget.id,
      () => rejectAccount(rejectTarget.id, reason),
      "تعذّر رفض الحساب",
      `تم رفض حساب «${rejectTarget.name}».`,
    );

    if (succeeded) closeRejectDialog();
  };

  const resetPageAnd = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const isRejectBusy = busyAccountId === rejectTarget?.id;

  return (
    <div dir="rtl" className="w-full min-w-0 p-4 sm:p-5 lg:p-6">
      <div className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[24px] font-bold text-[#00163B] sm:text-[28px]">مراجعة الحسابات</h1>
            <p className="mt-1 max-w-3xl text-[12px] leading-6 text-[#747780] sm:text-[13px]">
              افتح أي طلب واضغط «مراجعة»، علّم كل حقل صحيحاً أو يحتاج تعديلاً، ثم اقبل الحساب أو أرسل
              الحقول المطلوبة فقط لصاحبه.
            </p>
          </div>

          <button
            type="button"
            onClick={loadAccounts}
            disabled={isLoading}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#DDE1E7] bg-white px-3.5 text-[12px] font-semibold text-[#40577B] transition hover:bg-[#F4F6F9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiRefreshCw size={14} className={isLoading ? "animate-spin" : undefined} aria-hidden="true" />
            تحديث
          </button>
        </header>

        {actionError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#F2D1D1] bg-[#FDECEC] px-4 py-3 text-[12px] font-semibold text-[#C93C3C]"
          >
            <FiAlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {actionError}
          </div>
        ) : null}

        {actionNotice ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-[#CFE7D7] bg-[#F4FBF6] px-4 py-3 text-[12px] font-semibold text-[#15803D]"
          >
            <FiCheckCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            {actionNotice}
          </div>
        ) : null}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article key={stat.label} className="rounded-xl border border-[#0000000D] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 text-right">
                    <p className="text-[13px] font-medium text-[#747780]">{stat.label}</p>
                    <p className="mt-2 text-[24px] font-bold leading-none text-[#00163B]">
                      {isLoading ? "—" : stat.value}
                    </p>
                  </div>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${stat.iconClass}`}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                </div>
              </article>
            );
          })}
        </section>

        <section className="min-w-0 overflow-hidden rounded-xl border border-[#0000000D] bg-white shadow-sm">
          {/* تبويبات الحالة */}
          <div className="flex gap-1 overflow-x-auto border-b border-[#EEF0F3] px-3 pt-3 sm:px-4" role="tablist">
            {STATUS_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = statusTab === tab.value;

              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => resetPageAnd(setStatusTab)(tab.value)}
                  className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 pb-3 pt-1 text-[12px] font-semibold transition ${
                    isActive
                      ? "border-[#F2762E] text-[#00163B]"
                      : "border-transparent text-[#8A8D95] hover:text-[#40577B]"
                  }`}
                >
                  <Icon size={14} aria-hidden="true" />
                  {tab.label}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      isActive ? "bg-[#FFE9DA] text-[#C2581A]" : "bg-[#F1F3F5] text-[#747780]"
                    }`}
                  >
                    {isLoading ? "…" : (countByStatus[tab.value] ?? 0)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">البحث في الحسابات</span>
              <FiSearch
                size={17}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#8A8D95]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => resetPageAnd(setSearchTerm)(event.target.value)}
                placeholder="بحث باسم النشاط أو صاحبه أو البريد أو الهاتف..."
                className="h-10 w-full rounded-lg border border-[#DDE1E7] bg-white pl-3 pr-9 text-[12px] text-[#191C1D] outline-none transition placeholder:text-[#A1A3AA] focus:border-[#40577B] focus:ring-2 focus:ring-[#40577B]/10"
              />
            </label>

            <select
              value={typeFilter}
              onChange={(event) => resetPageAnd(setTypeFilter)(event.target.value)}
              className="h-10 min-w-[145px] rounded-lg border border-[#DDE1E7] bg-white px-3 text-[12px] text-[#44474F] outline-none focus:border-[#40577B]"
              aria-label="تصفية حسب نوع الحساب"
            >
              <option value="الكل">كل الأنواع</option>
              <option value="مورد">مورد</option>
              <option value="متجر">متجر</option>
            </select>
          </div>

          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[980px] text-right">
              <thead>
                <tr className="bg-[#F4F6F9] text-[11px] font-semibold text-[#747780]">
                  <th className="px-5 py-3">الحساب</th>
                  <th className="px-5 py-3">النوع</th>
                  <th className="px-5 py-3">رقم الهاتف</th>
                  <th className="px-5 py-3">تاريخ التقديم</th>
                  <th className="px-5 py-3">الحالة</th>
                  <th className="px-5 py-3 text-center">الإجراءات</th>
                </tr>
              </thead>

              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-14 text-center">
                      <FiLoader size={26} className="mx-auto animate-spin text-[#40577B]" aria-hidden="true" />
                      <p className="mt-3 text-[13px] font-semibold text-[#00163B]">جارٍ تحميل طلبات الانضمام...</p>
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-14 text-center">
                      <p className="text-[13px] font-semibold text-[#C93C3C]">{loadError}</p>
                      <button
                        type="button"
                        onClick={loadAccounts}
                        className="mt-4 h-9 rounded-lg bg-[#00163B] px-4 text-[12px] font-semibold text-white transition hover:bg-[#062454]"
                      >
                        إعادة المحاولة
                      </button>
                    </td>
                  </tr>
                ) : visibleAccounts.length > 0 ? (
                  visibleAccounts.map((account) => {
                    const isBusy = busyAccountId === account.id;

                    return (
                      <tr
                        key={account.id}
                        onClick={() => openReview(account)}
                        className="cursor-pointer border-t border-[#EEF0F3] text-[12px] text-[#44474F] transition hover:bg-[#FAFBFC]"
                      >
                        <td className="px-5 py-3.5">
                          <span className="flex items-center gap-2.5">
                            <AccountAvatar account={account} />
                            <span className="min-w-0">
                              <span className="block truncate font-semibold text-[#00163B]">{account.name}</span>
                              <span className="block truncate text-[11px] text-[#8A8D95]" dir="ltr" style={{ textAlign: "right" }}>
                                {account.email}
                              </span>
                            </span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <AccountTypeBadge type={account.accountType} />
                        </td>
                        <td className="px-5 py-3.5 font-medium" dir="ltr" style={{ textAlign: "right" }}>
                          {account.phone || "—"}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5">{formatDate(account.submittedAt)}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={account.status} />
                            {isResubmitted(account) ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF3FA] px-2 py-1 text-[10px] font-semibold text-[#40577B]">
                                <FiRotateCcw size={10} aria-hidden="true" /> أُعيد إرساله
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-5 py-3.5" onClick={(event) => event.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openReview(account)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#00163B] px-3 text-[11px] font-semibold text-white transition hover:bg-[#062454]"
                            >
                              <FiClipboard size={13} aria-hidden="true" />
                              {account.status === ACCOUNT_STATUS.UNDER_REVIEW ? "مراجعة" : "عرض"}
                            </button>

                            {account.status === ACCOUNT_STATUS.UNDER_REVIEW ? (
                              <button
                                type="button"
                                onClick={() => handleApprove(account)}
                                disabled={isBusy}
                                title="قبول مباشر دون مراجعة الحقول"
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#CFE7D7] bg-[#F4FBF6] px-2.5 text-[11px] font-semibold text-[#15803D] transition hover:bg-[#EAF8EF] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {isBusy ? (
                                  <FiLoader size={13} className="animate-spin" aria-hidden="true" />
                                ) : (
                                  <FiCheckCircle size={13} aria-hidden="true" />
                                )}
                                قبول
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => openRejectDialog(account)}
                              disabled={isBusy || account.status === ACCOUNT_STATUS.REJECTED}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#F2D1D1] bg-white px-2.5 text-[11px] font-semibold text-[#C93C3C] transition hover:bg-[#FDECEC] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <FiXCircle size={13} aria-hidden="true" />
                              رفض
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-5 py-14 text-center">
                      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F4F8] text-[#7B879B]">
                        <FiUsers size={21} aria-hidden="true" />
                      </span>
                      <p className="mt-3 text-[13px] font-semibold text-[#00163B]">
                        {statusTab === ACCOUNT_STATUS.UNDER_REVIEW && !searchTerm
                          ? "لا توجد طلبات بانتظار مراجعتك 🎉"
                          : "لا توجد حسابات مطابقة"}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t border-[#EEF0F3] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <p className="text-[11px] text-[#8A8D95]">
              عرض {filteredAccounts.length === 0 ? 0 : startIndex + 1} -{" "}
              {Math.min(startIndex + PAGE_SIZE, filteredAccounts.length)} من أصل {filteredAccounts.length} حساب
            </p>

            <div className="flex items-center gap-1.5" dir="ltr">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={safeCurrentPage === 1}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDE1E7] bg-white text-[#40577B] transition hover:bg-[#F4F6F9] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="الصفحة السابقة"
              >
                <FiChevronLeft size={15} aria-hidden="true" />
              </button>

              {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[11px] font-semibold transition ${
                    page === safeCurrentPage
                      ? "bg-[#00163B] text-white"
                      : "border border-[#DDE1E7] bg-white text-[#40577B] hover:bg-[#F4F6F9]"
                  }`}
                  aria-current={page === safeCurrentPage ? "page" : undefined}
                >
                  {page}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={safeCurrentPage === totalPages}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DDE1E7] bg-white text-[#40577B] transition hover:bg-[#F4F6F9] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="الصفحة التالية"
              >
                <FiChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {reviewAccount ? (
        <AccountReviewModal
          key={`${reviewAccount.id}-${reviewAccount.status}`}
          account={reviewAccount}
          busy={busyAccountId === reviewAccount.id}
          onClose={closeReview}
          onApprove={() => handleApprove(reviewAccount)}
          onReject={() => openRejectDialog(reviewAccount)}
          onRequestChanges={(fields, note) => handleRequestChanges(reviewAccount, fields, note)}
        />
      ) : null}

      {rejectTarget ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#00163B]/45 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isRejectBusy) closeRejectDialog();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-dialog-title"
            className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="px-5 pt-6 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FDECEC] text-[#C93C3C]">
                <FiXCircle size={22} aria-hidden="true" />
              </span>
              <h2 id="reject-dialog-title" className="mt-4 text-[17px] font-bold text-[#00163B]">
                {REJECT_DIALOG.title}
              </h2>
              <p className="mt-2 text-[12px] leading-6 text-[#747780]">
                <span className="mx-1 font-bold text-[#00163B]">{rejectTarget.name}</span>—{" "}
                {REJECT_DIALOG.description}
              </p>
              <p className="mt-1 text-[11px] text-[#8A8D95]">
                إن كانت المشكلة في حقل أو مستند يمكن تصحيحه، استخدم «طلب تعديل» بدلاً من الرفض.
              </p>
            </div>

            <div className="px-5 pb-1 pt-5">
              <label className="block text-right text-[12px] font-semibold text-[#333842]">
                سبب الرفض
                <textarea
                  value={reasonText}
                  onChange={(event) => setReasonText(event.target.value)}
                  rows={4}
                  maxLength={500}
                  placeholder="اكتب سبب رفض الحساب..."
                  className="mt-2 w-full resize-none rounded-xl border border-[#DDE1E7] bg-white p-3 text-[12px] leading-6 text-[#333842] outline-none transition focus:border-[#C93C3C] focus:ring-2 focus:ring-[#C93C3C]/10"
                />
              </label>
              <p className="mt-1 text-left text-[10px] text-[#A1A3AA]">{reasonText.length}/500</p>
            </div>

            <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#EEF0F3] bg-[#FAFBFC] px-5 py-4">
              <button
                type="button"
                onClick={closeRejectDialog}
                disabled={isRejectBusy}
                className="h-9 min-w-[100px] rounded-lg border border-[#DDE1E7] bg-white px-4 text-[12px] font-semibold text-[#40577B] transition hover:bg-[#F4F6F9] disabled:cursor-not-allowed disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmReject}
                disabled={!reasonText.trim() || isRejectBusy}
                className="inline-flex h-9 min-w-[100px] items-center justify-center gap-1.5 rounded-lg bg-[#C93C3C] px-4 text-[12px] font-semibold text-white transition hover:bg-[#B43434] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isRejectBusy ? <FiLoader size={14} className="animate-spin" aria-hidden="true" /> : null}
                تأكيد الرفض
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
