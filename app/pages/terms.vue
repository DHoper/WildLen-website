<script setup lang="ts">
import LegalDocument, { type LegalSection } from '~/components/content/LegalDocument.vue'

const { t, locale } = useI18n()

const zh: LegalSection[] = [
  { title: '服務說明', body: ['WildLens（以下稱「本平台」）提供野生動物攝影與觀察紀錄的分享、探索與交流服務。使用本平台即表示你同意本條款。'] },
  { title: '帳號', body: ['你需提供正確的註冊資料並妥善保管密碼。你須年滿 13 歲；未滿 18 歲者應經法定代理人同意。', '你可以隨時於帳號設定中下載個人資料或刪除帳號。'] },
  { title: '你的內容', body: ['你保有上傳內容的著作權。為提供服務，你授權本平台以非專屬、全球、免權利金方式儲存、展示、重製（例如產生縮圖）與散布你的內容；刪除內容後授權即終止（已備份或已被他人分享的合理範圍除外）。', '你保證擁有上傳內容的權利，且內容不侵害他人權益。'] },
  { title: '野外倫理與禁止行為', body: ['禁止上傳以餵食、誘拍、干擾或傷害野生動物方式取得的內容；禁止公開敏感物種的精確位置；禁止騷擾、仇恨、詐騙、垃圾訊息及違法內容。', '本平台得依社群守則移除內容、限制或停用違規帳號。'] },
  { title: '物種資料與位置', body: ['物種鑑定與分布資訊由社群提供，僅供參考，不保證正確。敏感物種的位置會依系統規則模糊化。'] },
  { title: '免責與責任限制', body: ['本平台以「現況」提供服務。於法律允許範圍內，對於因使用本平台所生之間接或衍生損害不負賠償責任。野外活動請自行評估風險並遵守當地法規。'] },
  { title: '條款修改與準據法', body: ['本平台得修改本條款，重大變更將於網站公告或以電子郵件通知。本條款以中華民國法律為準據法，並以臺灣臺北地方法院為第一審管轄法院。'] }
]
const en: LegalSection[] = [
  { title: 'The service', body: ['WildLens (the “Platform”) lets you share, explore and discuss wildlife photography and field observations. By using the Platform you agree to these Terms.'] },
  { title: 'Accounts', body: ['Provide accurate information and keep your password safe. You must be at least 13; if you are under 18 you need a parent or guardian’s consent.', 'You can download your data or delete your account at any time in Settings.'] },
  { title: 'Your content', body: ['You keep the copyright in what you upload. To run the service you grant us a non-exclusive, worldwide, royalty-free licence to store, display, reproduce (e.g. create thumbnails) and distribute your content; it ends when you delete the content (except for reasonable backups or content others have already shared).', 'You confirm you have the rights to what you upload and that it doesn’t infringe anyone else’s rights.'] },
  { title: 'Field ethics & prohibited conduct', body: ['Don’t upload content obtained by feeding, baiting, disturbing or harming wildlife; don’t reveal precise locations of sensitive species; no harassment, hate, scams, spam or illegal content.', 'We may remove content and restrict or suspend accounts that break the community guidelines.'] },
  { title: 'Species data & locations', body: ['Identifications and distribution data come from the community and are provided for reference only. Locations of sensitive species are approximated by the system.'] },
  { title: 'Disclaimer & liability', body: ['The Platform is provided “as is”. To the extent permitted by law we are not liable for indirect or consequential damages. Assess the risks of outdoor activities yourself and follow local regulations.'] },
  { title: 'Changes & governing law', body: ['We may update these Terms and will announce material changes on the site or by email. These Terms are governed by the laws of Taiwan (R.O.C.), with the Taipei District Court as the court of first instance.'] }
]
const sections = computed(() => (locale.value === 'en' ? en : zh))
usePageSeo(() => ({ title: t('footer.terms') }))
</script>

<template>
  <LegalDocument :title="t('footer.terms')" updated="2026-11-08" :sections="sections" />
</template>
