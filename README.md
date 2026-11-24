# WildLen-website

WildLens 野生動物攝影 × 觀察紀錄社群的前台網站。

- **後端**：[WildLen-backend](https://github.com/DHoper/WildLen-backend)
- **後台**：[WildLen-admin](https://github.com/DHoper/WildLen-admin)

## 功能

| 區塊 | 內容 |
| --- | --- |
| 首頁 | 探索 / 紀錄 / 分享 三段理念輪播、最新文章、熱門照片、社群圖鑑、社區熱議 |
| 文章 | 編輯部文章，標籤篩選、搜尋、熱門排序、延伸閱讀 |
| 探索地圖 | MapLibre 地圖（集群、繁中地名），依物種與月份篩選，隨畫面更新側欄清單 |
| 物種圖鑑 | 物種列表、物種頁（保育等級、出沒季節長條圖、觀察者統計、社群紀錄、分布地圖連結） |
| 照片牆 | 瀑布流、無限載入；照片頁含多圖瀏覽、全螢幕、拍攝資訊、位置地圖 |
| 分享照片 | 自動讀取 EXIF（時間 / GPS / 相機）、物種標記、地點搜尋與點選、位置公開程度 |
| 社區 | 討論貼文（富文字、插圖、標籤）與投票（投票後才顯示結果） |
| 個人 | 個人頁（照片 / 個人圖鑑 / 貼文 / 投票）、帳號設定、通知 |

### 位置隱私

- 上傳前在瀏覽器內縮圖並重新編碼，**移除 EXIF（含 GPS）**，原始座標不會隨圖片外流
- 每張照片可選 精確 / 模糊（約 10 公里）/ 不公開；敏感物種強制模糊（伺服器端也會強制）

## 技術

Vue 3.5 · Vite 7 · TypeScript · Tailwind CSS 4 · Pinia · TanStack Query · MapLibre GL + OpenFreeMap（免金鑰）· Quill 2 · exifr

## 開發

```sh
npm install
cp .env.example .env     # VITE_API_URL 指向後端，例如 http://localhost:3000/api
npm run dev              # http://localhost:5173
```

| 指令 | 說明 |
| --- | --- |
| `npm run dev` | 開發伺服器 |
| `npm run build` | 型別檢查 + 打包到 `dist/` |
| `npm run typecheck` | vue-tsc 型別檢查 |
| `npm run lint` | ESLint（flat config）|

> 後端的 `CORS_ORIGINS` 需包含網站網址。

## 專案結構

```
src/
  api/            fetch 封裝、型別、各資源 API
  stores/         auth（登入狀態）、ui（toast / 確認視窗）
  composables/    表單、路由查詢參數、按讚 / 瀏覽、離開保護、meta
  components/
    layout/       Header（含通知）、Footer、登入頁框架
    ui/           Logo、頭像、標籤、分頁、搜尋框、空狀態…
    content/      文章 / 照片 / 貼文 / 投票卡片、留言區、按讚、富文字顯示
    species/      保育等級徽章、物種選擇器、月份長條圖
    form/         圖片上傳、富文字編輯器、標籤選擇
    map/          MapLibre 載入、地點選擇器、靜態地圖
  utils/          日期格式、圖片尺寸、Delta → 安全 HTML、EXIF、圖片壓縮
  views/          各頁面
```

富文字內容以 Quill Delta 儲存，顯示時由 `utils/delta.ts` 轉為 HTML：所有文字跳脫、只輸出白名單格式與 http(s) 連結。
