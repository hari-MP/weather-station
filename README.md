# Weather Station (Simulation G0281 Core)

A single-screen 2D HTML5 Canvas meteorological simulation game built with separated `index.html`, `style.css`, and `game.js` files.

## How to Run
1. Extract the ZIP archive into a folder.
2. Open `index.html` in any modern web browser (Chrome, Edge, Firefox, Safari). No build tools or external servers required.

## Gameplay & Mechanics
- **Controls:** `WASD` or `Arrow Keys` to pilot the meteorological field drone.
- **Level 1 (Training):** Single-screen layout with no timer. Deploy the **Thermometer (`T-01`)**, **Barometer (`B-02`)**, and **Hygrometer (`H-03`)** onto their target pads, read the unlocked telemetry values, match them against the **Forecast Matrix**, and submit the correct weather prediction.
- **Level 2 (Escalation):** Adds moving storm hazard blockers (which deduct 5 seconds and 50 points upon collision) and a **45-second** countdown timer.
- **HUD & States:** Tracks current level, deployed sensors, score, countdown timer, level/full restart controls, and complete win/lose overlays.
# weather-station
