# Weather Station (Simulation G0281 Core)

A single-screen 2D HTML5 Canvas meteorological simulation game built with separated `index.html`, `style.css`, and `game.js` files.

## How to Run
1. Extract the ZIP archive into a folder.
2. Open `index.html` in any modern web browser (Chrome, Edge, Firefox, Safari). No build tools or external servers required.

## Gameplay & Mechanics
- **Controls:** `WASD`, `Arrow Keys`, or the on-screen arrows on touch devices to pilot the meteorological field drone; press `P` to pause/resume and `R` to restart the active level. Use **Enter Fullscreen** for an expanded view. The game also pauses when its window loses focus.
- **Level 1 (Training):** Single-screen layout with no timer. Deploy the **Thermometer (`T-01`)**, **Barometer (`B-02`)**, and **Hygrometer (`H-03`)** onto their target pads, read the unlocked telemetry values, match them against the **Forecast Matrix**, and submit the correct weather prediction.
- **Level 2 (Escalation):** Adds moving storm hazard blockers and a **45-second** countdown timer.
- **Level 3 (Severe Weather):** Uses a tighter **40-second** timer, more hazards, and more obstacles.
- **Level 4 (Storm Front):** Uses a **32-second** timer, faster blockers, and a denser obstacle layout.
- **Level 5 (Core Storm):** Final mission with a **25-second** timer, rapid hazards, and the most complex route.
- **Replay Variety:** Telemetry readings vary each time while staying within the correct forecast category.
- **HUD & States:** Tracks current level, deployed sensors, current and saved best scores, a color-coded countdown bar, level/full restart controls, and complete win/lose overlays.
# weather-station
