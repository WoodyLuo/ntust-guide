# 一起認識臺科大

給高中生與準新生的單頁式校園探索網站。使用原生 HTML、CSS、JavaScript 製作，不需安裝套件或建置工具。

## 開啟網站

直接開啟 `index.html`，或在此資料夾執行：

```sh
python3 -m http.server 8000
```

再前往 <http://localhost:8000>。

## 互動內容

- 坂守與蘿絲的分段式導覽對話。
- 封面與四個導覽主題分頁呈現，切換時有書本翻頁動畫，並可用上一頁／下一頁控制。
- 角色動畫：每位吉祥物各有一般步速與快步兩種走路 GIF，以及一個說話 GIF。走路影格採用一致比例與落地基準，循環加入中間踏步影格；說話循環加入半開嘴過渡，保留四次完整嘴形開合與一次眨眼。整體播放速度已調為原版的 0.8 倍。
- 依興趣推薦學院，也可依分類篩選七個學院並展開簡介。
- 校園地圖分成教學大樓、行政處室、公共與宿舍三個圖層；代碼與數字標記依配置圖整理，位置以原圖像素座標換算，視窗尺寸變動時會重新定位。可點選地標查看介紹，也可探索讀書、生活、初訪三條路線。
- 可放大的配置圖、行動版導覽選單，以及尊重減少動態偏好的動畫設定。

## 圖片素材

- `assets/benjamin-guide.gif` 和 `assets/rossie-guide.gif` 是由 `NTUST_TigerDuck05.jpg` 裁切並製成的循環 GIF；同名 PNG 是減少動態偏好下使用的靜態版本。可在 macOS 上執行 `swift scripts/make-mascot-gifs.swift` 重新產生。
- 六個動作 GIF 位於 `assets/benjamin-walk.gif`、`assets/benjamin-walk-brisk.gif`、`assets/benjamin-talk.gif`、`assets/rossie-walk.gif`、`assets/rossie-walk-brisk.gif`、`assets/rossie-talk.gif`。走路姿勢圖與中間步態圖以 built-in imagegen 依原吉祥物插畫生成，再由 `swift scripts/make-mascot-actions.swift` 裁格與組成動畫；說話影格由同一腳本加入半開嘴形與眨眼。蘿絲張嘴時會分開上下喙，露出喙內空間。
- `assets/ntust-campus-map.jpg` 是由 `layout_ntust_20251205-L.jpg` 縮圖輸出，讓地圖更適合網頁載入。
- 吉祥物姓名依臺科大公開資料採用「坂守（Benjamin）」與「蘿絲（Rossie）」的寫法。

## 內容參考

- [臺科大學校簡介](https://www.ntust.edu.tw/p/412-1000-95.php?Lang=zh-tw)
- [臺科大吉祥物故事](https://www.ntust.edu.tw/p/404-1000-54016.php?Lang=zh-tw)
- [臺科大官方網站](https://www.ntust.edu.tw/)
