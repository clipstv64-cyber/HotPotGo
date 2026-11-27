# Abnahmetests Tragen/Werfen

- `node tests/carry/acceptance.js [RegEx-Filter]` startet das Spiel headless (Electron-Self-Test, xvfb + SwiftShader) und führt die Tests aus `tests.json` aus.
- Jeder Test: `view` (Koch platzieren, danach ein Frame) und `body` (läuft im Spiel; `RUN(s)` simuliert Spielzeit synchron, `FALL()` wartet auf Landung, `res(ID, ok, info)` meldet).
- Ein kompletter Lauf dauert in Software-Rendering etwa 6–8 Minuten.
- Baseline (Commit a3f32c6, vor der Umsetzung): 0 PASS / 34 FAIL im Gesamtlauf. Grund: Die Hooks fehlen, deshalb fehlt auch `debugReset`, und Zustand aus früheren Tests bleibt liegen. AK-10.1 einzeln: PASS. AK-4.2 einzeln: FAIL (Stapeldefekt reproduziert).
