# TripPlanner

旅遊規劃工具(個人 side project)。PWA,電腦/手機皆可用。

## 階段

| 階段 | 地圖 | 資料 | 登入 | 部署 | 狀態 |
|---|---|---|---|---|---|
| 1 本機 | Leaflet + OSM | IndexedDB(Dexie) | 無 | localhost | **進行中** |
| 2 上線 | 同 | Supabase | Magic Link | Cloudflare Pages | 待 |
| 3 升級 | Google Maps | 同 | Google | 同 | 待 |

完整決策見 `C:\Work\02_Docs\Personal\TripPlanner\規劃.md`。

## 開發

```
npm install
npm run dev      # http://localhost:5173,手機同 Wi-Fi 用 Network 網址
npm test         # Vitest 純邏輯測試
npm run build    # 產出 dist/(含 PWA service worker)
```

## 結構

```
src/
  domain/      純邏輯與型別:types、days(日期展開/增刪)、order(排序)、transfer(匯出匯入)、nav(導航網址)
  data/        TripRepository 介面 + dexieRepository 實作
  map/         PlaceSearchProvider 介面 + nominatim 實作
  components/  trip/(TripForm、StopForm、StopList、DayMap、PlaceSearch)、ui/(shadcn)
  pages/       TripsPage(列表)、TripPage(日 tab + Stop + 地圖)
```

換階段只動 `data/`、`map/` 的實作,UI 不改。

## 目錄
- 文件、筆記:`C:\Work\02_Docs\Personal\TripPlanner\`
- 金鑰、.env:`C:\Work\07_Keys\`(不進 repo)

## 進度
- 2026-10-26 行程名稱可點:清單與地圖 popup 名稱直連 Google Maps 地點頁(placeId → 座標 → 名稱+地址)。
- 2026-10-24 建立專案
- 2026-10-25 備案改編號 備1、備2…(清單與地圖 pin 一致,與正式序號各自計數)。
- 2026-10-25 地圖右上「備案 N」鍵:一鍵隱藏/顯示所有備案 pin(含備案子景點),狀態存 localStorage。
- 2026-10-25 地圖父子同顯:子 pin 白底色框編號、父→子輻條、父 pin 彈出框列子景點並可隱藏;收合狀態清單/地圖共用。
- 2026-10-25 子景點(一層深,父卡片內縮排,地圖小 pin)。
- 2026-10-25 分類配色(景點/餐廳/住宿/交通/其他)+ 備案標註。
- 2026-10-25 階段 1 骨架:Trip/Day/Stop CRUD、Dexie、Leaflet 每日地圖、Nominatim 搜尋、拖拉/上下排序、匯出匯入、PWA 安裝提示。瀏覽器實測通過。
