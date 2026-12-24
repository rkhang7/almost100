# Manual Physical-Device QA Checklist — Almost100

**Status Summary:** All physical-device manual checks below are currently **NOT RUN** (automated Chromium desktop and mobile emulation do not replace real hardware verification). Do not mark any item as `PASS` without actually executing it on the target device and browser.

---

## 1. Test Environment Matrix

| Target Environment | Status | Tester | Date | Browser Version | Notes |
|---|---|---|---|---|---|
| Windows 11 · Google Chrome (Desktop) | NOT RUN | — | — | — | Mouse + keyboard + zoom |
| Windows 11 · Microsoft Edge (Desktop) | NOT RUN | — | — | — | Mouse + keyboard + zoom |
| Android · Google Chrome (Physical Phone) | NOT RUN | — | — | — | Real touch + orientation + backgrounding |
| iPhone · Apple Safari (Physical iOS) | NOT RUN | — | — | — | Real touch + pinch-zoom + safe-area + backgrounding |
| Stylus / Pen Hardware (Optional) | NOT RUN | — | — | — | Touch vs pen group separation |

---

## 2. Step-by-Step Verification Procedures

### A. Windows Chrome & Windows Edge (Desktop)
1. Start local static preview: `npm.exe run build` then `npm.exe run preview` (open the printed `http://127.0.0.1:4173` URL in Chrome and Edge).
2. **Homepage & Navigation:** Verify `/`, `/vi/best/`, `/vi/about/`, and all three game routes render cleanly with zero Console errors in DevTools (`F12`).
3. **Mouse Gameplay:**
   - **Vẽ vòng tròn (`/vi/perfect-circle/`):** Draw a smooth closed circle around the center dot; verify completed result, worst deviation highlight, and `"Chơi lại"`.
   - **Tìm tâm (`/vi/find-center/`):** Drag and release near the circle center; verify result markers and zoom detail when error <= 15 units.
   - **Đếm 10 giây (`/vi/perfect-second/`):** Start, wait ~10s, stop; verify masked `?` during play, exact ms deviation, and `"Chuột"` best category.
4. **Browser Zoom (`100%`, `125%`, `150%`):** At each zoom level (`Ctrl` + `+`/`-`), verify zero horizontal overflow, legible text, square `1:1` canvases, and accessible buttons across all routes.
5. **Status:** `[ ] NOT RUN` (Chrome) · `[ ] NOT RUN` (Edge)

### B. Android Chrome & iPhone Safari (Physical Mobile)
1. Serve `out/` on the local LAN or staging HTTPS host reachable from the phone (for clipboard API testing on mobile, HTTPS or `localhost` tunnel may be required by Safari/Chrome).
2. **Touch Drawing (`/vi/perfect-circle/`):**
   - Draw a full circle with one continuous finger gesture.
   - **Expected:** The page must **not** scroll or rubber-band while drawing on `<canvas>`; scrolling outside `<canvas>` still works; result `"Chơi lại"` button is immediately visible without excessive scrolling; saved under `"Cảm ứng"` (`touch`).
3. **Touch Aiming & Magnifier (`/vi/find-center/`):**
   - Touch and drag across the circle.
   - **Expected:** Loupe magnifier appears offset above/below the finger without revealing the hidden center; releasing submits once; tapping outside the board resets cleanly without saving.
4. **Mobile Orientation Changes (`Portrait` ↔ `Landscape`):**
   - Rotate the phone between portrait and landscape on `/`, `/vi/perfect-circle/`, `/vi/find-center/`, `/vi/perfect-second/`, and `/vi/best/`.
   - **Expected:** Canvases remain `1:1` square without stretching; no controls clip or overlap; no horizontal scrollbar appears; active round coordinates remain consistent.
5. **iPhone Safe Area & Pinch Zoom:**
   - Check notch/Dynamic Island and home-indicator bottom bar clearance on Safari; confirm two-finger pinch-zoom works on `/`, `/vi/best/`, and `/vi/about/`.
6. **Status:** `[ ] NOT RUN` (Android Chrome) · `[ ] NOT RUN` (iPhone Safari)

### C. Stylus Drawing (Where Available)
1. On a pen-capable tablet/2-in-1 or stylus device, complete a round on `/vi/perfect-circle/` and `/vi/find-center/` using the stylus.
2. Open `/vi/best/`.
3. **Expected:** Stylus results are recorded under `"Bút cảm ứng"` (`pen`), strictly separate from `"Chuột"` (`mouse`) and `"Cảm ứng"` (`touch`).
4. **Status:** `[ ] NOT RUN`

### D. Clipboard Permissions & Sharing
1. Complete a round and click `"Thách bạn"`.
2. **When clipboard permission is granted:** Verify button updates to `"Đã sao chép"`, confirmation message `"Đã sao chép thử thách! Gửi cho bạn bè ngay nhé."` appears, and pasting into a text editor shows the expected Vietnamese challenge text (with no `localhost` / `127.0.0.1` URL).
3. **When clipboard permission is denied / blocked:** Verify no crash occurs and the readonly manual copy input appears (`"Không thể tự sao chép. Hãy sao chép thủ công:"`) with selectable share text.
4. **Status:** `[ ] NOT RUN`

### E. Real Tab Switching, Window Blur & Mobile Backgrounding
1. **Real Tab Switch (`TAB_HIDDEN`):**
   - Start a round on `/vi/perfect-second/` (after pressing `"Bắt đầu"`) or `/vi/find-center/`.
   - Switch to a completely different browser tab for 1 second, then switch back.
   - **Expected:** `document.hidden === true` triggers `"Lượt chơi đã hủy"` (`"Lượt chơi đã bị hủy vì bạn chuyển sang tab khác."`), stays on the game URL, and saves **nothing** to `/vi/best/`.
2. **Window Blur (`WINDOW_BLUR`):**
   - Start a round on `/vi/perfect-second/` or mid-stroke on `/vi/perfect-circle/`, then click another desktop application window (or press `Alt+Tab`).
   - **Expected:** Round transitions to `"Lượt chơi đã hủy"` (`"Lượt chơi đã bị hủy vì cửa sổ mất tiêu điểm."`) with no saved score.
3. **Mobile App Backgrounding:**
   - Start `/vi/perfect-second/` on Android Chrome / iPhone Safari, press Home / switch to another app, then return to the browser.
   - **Expected:** Active round is cancelled cleanly without recording a fake elapsed time or redirecting away.
4. **Status:** `[ ] NOT RUN`

### F. Storage Persistence, Memory Fallback & Multiple Tabs
1. **Score Persistence Across Reload:**
   - Complete rounds in all 3 games, inspect `/vi/best/`, close and reopen the browser tab, and reload `/vi/best/`.
   - **Expected:** Personal bests and newest-first history (up to 20 per group) persist accurately.
2. **Memory Fallback Mode:**
   - Open a browser context with `localStorage` blocked (or strict storage blocking settings) and complete a round.
   - **Expected:** Temporary session banner appears (`"Kết quả đang được lưu tạm trong phiên này."`), game remains fully playable, and no uncaught exceptions occur.
3. **Multiple Tabs & Conflict Protection:**
   - Open `/vi/best/` in Tab A and `/vi/perfect-second/` in Tab B.
   - Complete a new high score in Tab B, then attempt `"Xóa tất cả dữ liệu"` in Tab A without refreshing Tab A first.
   - **Expected:** Tab A detects the external storage change, shows the conflict banner without silently wiping Tab B's newer record, and offers explicit confirmation before reloading from storage.
4. **Status:** `[ ] NOT RUN`
