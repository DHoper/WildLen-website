<script setup lang="ts">
import LegalDocument, { type LegalSection } from '~/components/content/LegalDocument.vue'

const { t, locale } = useI18n()

const zh: LegalSection[] = [
  { title: '我們蒐集的資料', body: ['帳號資料：信箱、顯示名稱、密碼（僅儲存雜湊值）、頭像與興趣。', '你上傳的內容：照片、描述、物種、拍攝時間、位置、相機資訊、留言、投票與按讚。', '技術資料：為安全與防濫用目的所需的 IP 位址、裝置與瀏覽器資訊、操作紀錄。'] },
  { title: '照片中的位置資訊', body: ['照片在你的裝置上就會先移除 EXIF（含 GPS）再上傳。你選擇的拍攝地點會依「精確 / 模糊 / 不公開」設定呈現；敏感物種一律只公開約 10 公里範圍。', '精確座標僅你本人與平台管理員可見。'] },
  { title: '使用目的', body: ['提供與改善服務、帳號安全與驗證、寄送服務通知（例如驗證信、密碼重設、互動通知）、內容審核與防濫用、匿名統計。', '我們不會販售你的個人資料或精確位置。'] },
  { title: '第三方服務', body: ['圖片儲存（Cloudinary）、電子郵件寄送、地圖圖資（OpenFreeMap / OpenStreetMap）、地名搜尋（Nominatim）。這些服務僅取得提供功能所必需的資料。'] },
  { title: 'Cookie', body: ['我們使用必要性 Cookie 維持登入狀態與語言偏好，不使用廣告追蹤 Cookie。'] },
  { title: '你的權利', body: ['依個人資料保護法與 GDPR，你可以查詢、更正、下載（帳號設定 → 下載我的資料）或刪除（帳號設定 → 刪除帳號）你的資料，也可以來信要求停止處理。'] },
  { title: '保存期間與聯絡方式', body: ['帳號存續期間保存你的資料；刪除帳號後，內容與圖片會立即刪除，備份於 30 天內清除。如有疑問，請聯絡 privacy@wildlens.app（上線前請替換為正式信箱）。'] }
]
const en: LegalSection[] = [
  { title: 'What we collect', body: ['Account data: email, display name, password (stored only as a hash), avatar and interests.', 'Your content: photos, descriptions, species, capture time, location, camera info, comments, votes and likes.', 'Technical data: IP address, device and browser information and activity logs needed for security and abuse prevention.'] },
  { title: 'Location data in photos', body: ['EXIF metadata (including GPS) is removed from photos on your device before upload. The location you choose is shown according to your Exact / Approximate / Hidden setting; sensitive species are only ever shown as a ~10 km area.', 'Exact coordinates are visible only to you and platform administrators.'] },
  { title: 'How we use data', body: ['To provide and improve the service, secure and verify accounts, send service emails (verification, password reset, activity notifications), moderate content, prevent abuse and produce anonymous statistics.', 'We never sell your personal data or precise locations.'] },
  { title: 'Third-party services', body: ['Image storage (Cloudinary), email delivery, map tiles (OpenFreeMap / OpenStreetMap) and place search (Nominatim). They receive only the data needed to provide their function.'] },
  { title: 'Cookies', body: ['We use essential cookies to keep you signed in and remember your language. We don’t use advertising or tracking cookies.'] },
  { title: 'Your rights', body: ['Under Taiwan’s Personal Data Protection Act and the GDPR you can access, correct, download (Settings → Download my data) or delete (Settings → Delete account) your data, or ask us to stop processing it.'] },
  { title: 'Retention & contact', body: ['We keep your data while your account exists. When you delete your account, your content and images are deleted immediately and backups are purged within 30 days. Questions: privacy@wildlens.app (replace with the production address before launch).'] }
]
const sections = computed(() => (locale.value === 'en' ? en : zh))
usePageSeo(() => ({ title: t('footer.privacy') }))
</script>

<template>
  <LegalDocument :title="t('footer.privacy')" updated="2026-11-08" :sections="sections" />
</template>
