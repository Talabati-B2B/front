import ResubmitAccountModal from '../../components/auth/ResubmitAccountModal'
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import {
  fetchUserProfile,
  toViewModel,
  updateProfileContact,
  viewProfileDocument,
  downloadProfileDocument,
  uploadProfileDocument,
  uploadProfileImage,
} from '../../services/profileService/profile'
import Sidebar from '../../components/Sidebar' // بدل Sidebar الجديد
import ProfileHeader from '../../components/ProfileHeader'
import DocumentsCard from '../../components/DocumentsCard'
import ContactCard from '../../components/ContactCard'
import NotesCard from '../../components/NotesCard'
import PendingStatusBar from '../../components/PendingStatusBar'
import PendingReviewNotice from '../../components/auth/PendingReviewNotice'
import Swal from 'sweetalert2'
import { getApiErrorMessage } from '../../utils/apiError'

function SupplierPendingDashboard() {
  const { user, refreshUser } = useAuth()
  const [resubmitOpen, setResubmitOpen] = useState(false)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState(null)

  // الحالة من السيرفر (البوابة حدّثتها قبل عرض هذه الشاشة)
  const approvalStatus = user?.status

  useEffect(() => {
    let active = true

    fetchUserProfile()
      .then((res) => {
        if (active) setProfile(toViewModel(res))
      })
      .catch((error) => {
        if (active) setProfileError(error)
      })

    return () => {
      active = false
    }
  }, [])

  // كل حفظ يرجّع الملف المحدَّث من السيرفر، فنعرضه مباشرة ونبلّغ بالنتيجة
  const saveToServer = async (request, successText) => {
    try {
      const result = await request()
      if (result?.profile) setProfile(result.profile)
      Swal.fire({ icon: 'success', title: successText, text: result?.message, timer: 2200, showConfirmButton: false })
      return result
    } catch (error) {
      Swal.fire({ icon: 'error', title: 'تعذّر الحفظ', text: getApiErrorMessage(error) })
      return { ok: false }
    }
  }

  const handleContactSubmit = (contact) =>
    saveToServer(() => updateProfileContact(contact), 'تم حفظ معلومات الاتصال')

  const handleDocumentAction = (action, document, file) => {
    if (action === 'view') return viewProfileDocument(document)
    if (action === 'download') return downloadProfileDocument(document)
    return saveToServer(() => uploadProfileDocument(document, file), `تم رفع ${document.title}`)
  }

  // الصورة تظهر في رأس الصفحة وفي الشريط الجانبي (يقرأ من AuthContext) فنحدّثهما معاً
  const handleProfileImageChange = async (file) => {
    const result = await saveToServer(() => uploadProfileImage(file), 'تم تحديث الصورة')
    if (result?.ok) refreshUser().catch(() => {})
    return result
  }

  if (profileError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F6F8]" dir="rtl">
        <PendingStatusBar />
        <p className="text-gray-500">تعذر تحميل بيانات الملف الشخصي.</p>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F6F8]" dir="rtl">
        <PendingStatusBar />
        <p className="text-gray-400">جارٍ التحميل...</p>
      </div>
    )
  }

  if (approvalStatus === 'approved') {
    return <Navigate to="/supplier-dashboard" replace />
  }

  // بيانات المورد كلها من /api/user/profile الآن، فلا حاجة لتجاوزها محلياً
  const displayProfile = profile

  const handleResubmit = () => {
    setResubmitOpen(true)
  }

  const handleResubmitted = () => {
    setResubmitOpen(false)
    refreshUser().catch(() => {})
  }

  return (
    <div className="min-h-screen flex bg-[#F5F6F8]" dir="rtl">
      {resubmitOpen ? (
        <ResubmitAccountModal
          role={'supplier'}
          onClose={() => setResubmitOpen(false)}
          onSubmitted={handleResubmitted}
        />
      ) : null}
      <PendingStatusBar />
      <Sidebar />

      <main className="flex flex-1 flex-col gap-4 pb-8 pl-14 pr-3 pt-16">
        <PendingReviewNotice status={approvalStatus} profile={displayProfile} />

        {approvalStatus === 'need_changes' ? (
          <section className="flex flex-col gap-3 rounded-xl border border-[#F2C8AD] bg-[#FFF8F3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[14px] font-bold text-[#8A4318]">الحساب يحتاج إلى تعديلات</h2>
              <p className="mt-1 text-[12px] leading-6 text-[#8A664F]">
                {displayProfile.needChangesReason ||
                  'حدّث البيانات أو المستندات المطلوبة ثم أعد إرسال الحساب للمراجعة.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleResubmit}
              className="h-10 shrink-0 rounded-xl bg-[#F2762E] px-5 text-[12px] font-bold text-white transition hover:bg-[#DC6826]"
            >
              إعادة الإرسال للمراجعة
            </button>
          </section>
        ) : null}

        <ProfileHeader profile={displayProfile} onImageChange={handleProfileImageChange} />

        <div className="grid grid-cols-1 items-start gap-x-7 gap-y-4 lg:grid-cols-[1fr_1.2fr]">
          <div className="flex flex-col gap-4">
            <ContactCard profile={displayProfile} onSubmit={handleContactSubmit} />
          </div>
          <div className="flex flex-col gap-4">
            <DocumentsCard documents={displayProfile.documents} onAction={handleDocumentAction} />
            <NotesCard />
          </div>
        </div>
      </main>
    </div>
  )
}

export default SupplierPendingDashboard
