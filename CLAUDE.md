# Fish 紐西蘭生活英語：每週預習＋作業網頁

## 這是什麼
Hugo 每週六替 Fish 上 2 小時「紐西蘭生活英語」（Fish 2027/2/12 出發去坎特伯雷大學）。這個網站是 Fish 下週課程的預習兼作業。每週日，Claude 會產出一份新的課程 JSON；這個 repo 只負責把 JSON 顯示成網頁。

## 技術
- GitHub Pages 靜態網站，公開。純 HTML + CSS + 原生 JS，不要 build 步驟、不要框架。
- 唯一的後端：Supabase 專案 `fish-nzenglish`（ref gtofgwfiiryfyhhjrpnk）的 `public.attempts` 表。網頁只能 INSERT（RLS + 欄位權限），不能讀；讀取只走 Hugo 的 Supabase connector。網頁只放 publishable key，絕不把 service/secret key 放進這個公開 repo。
- 手機優先（Fish 主要用手機）。介面中英雙語。
- 資料放在 data/lessons/lesson-YYYY-MM-DD.json，另有 data/index.json 列出所有課程：
  [{"lesson":1,"date":"2026-12-12","title_en":"...","title_zh":"...","file":"lessons/lesson-2026-12-12.json"}]
- 新增一週 = 加一個 JSON 檔 + 在 index.json 加一行，不用改程式。

## 頁面
1. 首頁：依日期列出每堂課（日期＋第幾堂＋中英主題），新的在上。點進去是該堂的學習總覽。
2. 單堂總覽頁（lesson.html?date=YYYY-MM-DD），分三區：
   - ① RNZ 新聞：標題、連結（新分頁開）、中文摘要、5 題四選一。點選後即時顯示對錯和 explanation_zh，最後顯示得分。news.type 是 video 時用 iframe 嵌入 YouTube；article 時顯示連結按鈕。
   - ② 情境預想：每個情境一張卡：中文情境、目標、think_about 提問（讓 Fish 自己先想）、useful_phrases（預設收起，點開才看）。這區不是作答，是讓 Fish 上課前先想像，上課時老師會現場隨機問。
   - ③ 單字表＋填空：單字表（word – definition_en；中文：zh、zh_note，加例句）；15 題三選一情境填空，句中 ___ 處，選完即時顯示對錯和解釋，最後顯示得分，可「重做錯題」。
3. 作答紀錄用 localStorage 存在 Fish 的手機（依 date 分開），不需要登入；每次作答／清除也會送一列到 Supabase `attempts`（assets/common.js 的 sync）。
   - 欄位：device_id, lesson_date, section（news | ex | scenario）, q_index（從 0 起算，對應 JSON 陣列位置）, action（answer | clear）, answer, is_correct（網頁用 JSON 的 answer 判斷）, client_ts, created_at。
   - 每題最新狀態看 view `public.latest_answers`。第一次作答 = 該題 created_at 最早的 answer 列。
   - 情境區每張卡有選填的英文作答框（progress.sc[i]），停止打字 2.5 秒後送出。
   - 老師自己的手機打開一次 `?teacher=1` 就不會送資料（`?teacher=0` 恢復）。
   - 因為 q_index 對應陣列位置，課程 JSON 發布後不要調換題目順序。

## JSON 格式（固定，每週一樣）
{
  "lesson": 1, "date": "2026-12-12", "title_en": "...", "title_zh": "...",
  "news": {"source": "RNZ", "type": "article | video", "title": "...", "url": "...", "published": "YYYY-MM-DD", "summary_zh": "...",
    "questions": [{"q_en":"...","q_zh":"...","options":["..","..","..",".."],"answer":"...","explanation_zh":"..."}]},
  "scenarios": [{"title_en":"...","title_zh":"...","setting_zh":"...","goal_zh":"...","think_about":["..."],"useful_phrases":["..."]}],
  "vocab": [{"word":"...","definition_en":"...","zh":"...","zh_note":"...","example":"..."}],
  "exercises": [{"scenario_en":"...","scenario_zh":"...","sentence":"含 ___ 的句子","options":["..","..",".."],"answer":"...","explanation_zh":"..."}]
}

## 開工方式
- 先在 repo 根目錄建立 CLAUDE.md，內容就是這則訊息，之後每次都照它做。
- 第一個任務：用第 1 堂（12/12）的資料 data/lessons/lesson-2026-12-12.json 做出完整可用的網站當範本。若 repo 裡還沒有這個檔案，先問 Hugo 要（他會貼上或上傳），不要自己編內容。
- 做完後啟用 GitHub Pages（main branch 根目錄），回報網址。

## 實作備註（網站已完成，之後照這裡維護）
- 檔案：index.html、lesson.html、assets/style.css、assets/common.js、assets/index.js、assets/lesson.js、.nojekyll。
- 每週新增：放 data/lessons/lesson-YYYY-MM-DD.json，並在 data/index.json 加一行（順序不拘，首頁會依日期新到舊排）。
- 選項顯示順序會依「日期＋題號」固定打亂（JSON 的 answer 常放第一個，不打亂會被猜出規律）；判斷對錯只比對 answer 文字，所以 answer 必須和 options 其中一個字串完全相同。
- news.type = video 時，url 放 YouTube 連結（watch?v=、youtu.be/、shorts/ 都可）。
- localStorage key：`nzenglish:<date>`，內容 `{news:{題號:選項文字}, ex:{題號:選項文字}}`。
