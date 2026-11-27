# AGENTS.md – Regeln für Coding-Agenten (Codex u. a.) in Hot Pot Go

## Projekt
- Desktop-Spiel: Electron + Three.js r128 + cannon-es, reines JavaScript **ohne Build-Schritt**. Start: `npm start`.
- Regeln und Zustand: `restaurant.js`. Interaktion, Hinweise, Besen: `gameplay.js`. Welt, Figuren, Bewegung: `index.html`.
- Fortschritt und alle Absprachen: `docs/FAHRPLAN.md`. **Absprachen dort sind verbindlich** (z. B. die Tastenbelegung).

## Arbeitsweise
1. Setze **nur** den Auftrag um, den du bekommen hast (`docs/carry-system/AUFTRAEGE.md`). Werte und Verhalten stehen in `docs/carry-system/SPEZIFIKATION.md`.
2. Triff **keine** Designentscheidungen. Wenn etwas fehlt oder widersprüchlich ist: nicht raten. Schreibe die Frage in `docs/carry-system/FRAGEN.md` und setze den Rest um.
3. Spielwerte stehen nur in `RULES.carry`. Keine Magic Numbers.
4. Stil wie im bestehenden Code: ES5-Funktionen, `var`, kurze Kommentare in Klammern, englische Spieltexte.
5. Zustandsänderungen nur über `act()`. Darstellung und Physik bleiben außerhalb des Zustands.
6. Bestehendes Verhalten darf sich nur ändern, wo die Spezifikation es verlangt.
7. Keine neuen Abhängigkeiten, keine neuen Asset-Dateien.

## Tests (Pflicht vor jeder Abgabe)
```
npm ci
node tests/carry/acceptance.js            # alle Abnahmetests, headless (xvfb-run nötig unter Linux)
node tests/carry/acceptance.js "AK-3"     # nur eine Gruppe
```
Die Tests brauchen Linux mit `xvfb-run` (oder WSL). Ohne diese Umgebung: Abgabe ohne Testlauf ausdrücklich als „nicht getestet" kennzeichnen.
Melde in deiner Abgabe die vollständige Ausgabe-Zeile `SUMME: …`. Ein Auftrag ist erst fertig, wenn seine AK-Tests PASS sind und alle zuvor bestandenen Tests weiterhin PASS sind.
Ändere die Tests in `tests/carry/` **nicht**. Falls ein Test fehlerhaft erscheint: Begründung in `FRAGEN.md`.
