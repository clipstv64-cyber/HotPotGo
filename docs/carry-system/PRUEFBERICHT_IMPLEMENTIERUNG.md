# Prüfbericht Implementierung: Werfen (R.E.P.O.-Vorbild, ohne Gewicht)

Stand 27.11.2026 · Branch `carry-system-spec` · Umsetzung: direkt durch den Supervisor (Freigabe der Auftraggeberin; kein Codex verfügbar)
Ausgeschlossen auf Wunsch: Gewicht und Tragegeschwindigkeit (Spez. §2, Auftrag C2, Tests AK-1.2 und AK-2.x entfernt).

## Geänderte Dateien
| Datei | Änderung |
|---|---|
| `restaurant.js` | `RULES.carry`; `act('throw')` mit Prüfung aller Argumente und Abklingzeit; `act('hit')`; Wurf-Laden (RMB), Flugvorschau mit Bodenring, Geräusche pick/throw/land; `letFall(it, vel)` mit Wurfstart vor Wänden; Vorderwand und Decke als Kollisionskörper; Stapeln über liegende Gegenstände; Figurenkörper für Gäste, Kellner, Putzhilfe; feinere Physikschritte für Würfe; Obergrenze 12 Körper in der Luft; Hinweistext; Controls-Zettel; Test-Hooks |
| `gameplay.js` | `extraRing`: Der vorhandene Ladering zeigt die Wurfladung an |
| `docs/FAHRPLAN.md` | Absprache „Tasten“ um das Werfen ergänzt |
| `docs/carry-system/*` | Spezifikation und Aufträge an die Entscheidung angepasst |
| `tests/carry/*` | Abnahmetests (siehe unten) |

## Testergebnis (selbst ausgeführt, headless Electron/SwiftShader)
`node tests/carry/acceptance.js` → **SUMME: 29 PASS, 0 FAIL, 0 ohne Ergebnis (von 29)**

| Gruppe | Ergebnis | Messwerte |
|---|---|---|
| AK-1.1 Konfiguration | PASS | alle Schlüssel vorhanden |
| AK-3.1–3.7 Werfen | PASS | v = 2,6 / 4,0 / 6,0 m/s bei Ladung 0,15 / 0,5 / 1; Winkel 8,0°; Mindestladung, Verbote (stew, parcel, boards, paint), Abklingzeit, 6 ungültige act-Argumente |
| AK-4.1.1–4.1.8 Wände | PASS | 8 Würfe aus 0,5 m vor Vorder-, Rück-, linker Wand, Theke, schräg und Ecke: alle Gegenstände bleiben im Raum |
| AK-4.2 Stapeln | PASS | zweite Schüssel y = 0,30 statt 0,10 (vorher: beide 0,10) |
| AK-4.3 Tunneln | PASS | 0 von 20 Würfen durch den Tisch |
| AK-4.4 Eigener Wurf | PASS | |
| AK-5.1 Topf | PASS | geschnittene Karotte per Wurf im Topf gezählt |
| AK-5.2 Schüssel am Boden | PASS | wird schmutzig |
| AK-5.3 Gast getroffen | PASS | Geduld 0,996 → 0,896, Gegenstand landet |
| AK-6.1 Vorschau | PASS | Abweichung 0,007 / 0,035 / 0,007 m (Grenze 0,3) |
| AK-7.1 Ladering | PASS | sichtbar, Ladung 0,50 nach 0,35 s |
| AK-7.2 Geräusche | PASS | pick, throw, land |
| AK-7.3 Hinweis | PASS | „Carrying a potato · right mouse: Throw“ |
| AK-8.1 Performance | PASS | 0,58 ms je `update` bei 10 Körpern in der Luft (Grenze 2 ms) |
| AK-9.1 Speichern im Flug | PASS | landet nach dem Laden |
| AK-10.1 Regression Loslassen | PASS | fällt in 1,22 s, Schüssel schmutzig (wie vorher) |

Sichtprüfung (Screenshots): Ladering in der Bildmitte und Hinweiszeile beim Laden sichtbar, die Karotte fliegt sichtbar. Der Bodenring war im Bildausschnitt nicht zu sehen (Landepunkt außerhalb des Bildes). Seine Position ist über AK-6.1 geprüft, seine Darstellung nicht.

## Abweichungen / gefundene Fehler während der Prüfung (behoben)
| # | Befund | Korrektur |
|---|---|---|
| K1 | Würfe aus Wandnähe landeten außerhalb des Gebäudes (z = 14,6 bzw. −14,0). Ursache: Der Schwebepunkt liegt hinter der Wand, wenn die Kamera an der Wand steht | Wurfstart wird per Strahl vom Koch auf seine Wandseite gesetzt (Spez. §3.8); danach AK-4.1 8/8 |
| K2 | Korrektur aus K1 zunächst wirkungslos (Körperposition vor der Korrektur gesetzt) | Körperposition nach der Korrektur neu gesetzt |
| K3 | Gasttreffer nicht erkannt: Gastposition war lokal statt Weltkoordinate | `getWorldPosition` |
| T1 | Testfehler: Blickrichtungen für linke Wand und Theke vertauscht | Tests korrigiert (yaw π/2 = −x) |
| T2 | Testfehler: AK-8.1 konnte wegen Abklingzeit nie 10 Körper gleichzeitig erzeugen | Test setzt die Abklingzeit während der Messung auf 0 und danach zurück |
| T3 | AK-7.3 las den ganzen Seitentext; eine Kurzmeldung des Vortests überdeckte den Hinweis | Test liest `.hp-carry`; `debugReset` löscht Kurzmeldungen |

## Nicht prüfbar / offen
| Punkt | Status |
|---|---|
| Echte Maus-Eingabe (RMB mit Pointer-Lock) | **nicht prüfbar** headless (kein Pointer-Lock). Getestet ist dieselbe Funktion `startCharge`/`releaseCharge` über Hooks. Bitte einmal von Hand testen: Kartoffel mit LMB halten, RMB halten, loslassen |
| Hörbarkeit/Klang der Geräusche | nicht prüfbar (kein Audio). Geprüft ist nur, dass sie ausgelöst werden |
| Darstellung des Bodenrings | nicht im Bild geprüft (siehe oben) |
| Mehrspieler-Synchronisation | **nicht prüfbar**: Mehrspieler existiert nicht. Würfe laufen über `act('throw')`/`act('hit')` und sind damit für eine Host-Prüfung vorbereitet |
| Bereits vorher vorhandener Fehler (nicht Teil des Auftrags) | Steht der Koch direkt an einer Wand, schwebt ein gehaltener Gegenstand sichtbar **hinter** der Wand (`floatAt`, Kamera liegt auf der Wandfläche). Beim normalen Fallenlassen landet er dann ebenfalls dahinter. Für Würfe ist das abgefangen (K1); für Halten/Fallenlassen nicht. Vorschlag: denselben Strahl vom Koch auch in `floatAt`/`letFall` verwenden. Wartet auf Freigabe |
| Gemeinsames Tragen, Fangen | bewusst zurückgestellt (Spez. §7) |
