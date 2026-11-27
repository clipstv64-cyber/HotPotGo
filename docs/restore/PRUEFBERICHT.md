# Restaurieren wie in House Flipper – Umsetzung & Prüfbericht

Stand 27.11.2026 · Branch `carry-system-spec` · Umsetzung direkt durch den Supervisor (Auftrag der Auftraggeberin)
Umfang laut Auftrag: Wände streichen, Fliesen, Tablet per Taste mit Anzeige unten rechts, Möbel usw. direkt im Tablet kaufen, Schrubben, Müllsack, Fenster putzen – „genau so wie in House Flipper“.

## 1. Was übernommen wurde – und woher (Belege aus RENOVIERUNG_Analyse_und_Konzept.md)
| Mechanik | House Flipper (belegt) | Hot Pot Go (umgesetzt) | Abweichung / eigene Festlegung |
|---|---|---|---|
| Tablet | HF1: Tablet mit TAB, enthält Shop (Q6) | **Tab** öffnet/schließt das Tablet überall; Anzeige „Tablet [Tab]“ unten rechts, ausgeblendet bei Pause/Startkarte/geöffnetem Tablet | Inhalt = das bestehende Büro-Programm (alle Seiten, Start auf „Shop“), im Tablet-Rahmen. Nicht während Sitzen, Kochen, Streichen, Verlegen, Tragen von Möbeln, Schrubben, Wischen, Wurf-Laden |
| Direkt kaufen | HF1: gekaufter Bodenbelag sofort nutzbar; Fliesenpaket wird gekauft und auf den Boden gestellt (Q5, Q25) | Im Tablet gekaufte Farbe/Dielen/Fliesen stehen **sofort vor dem Koch** auf dem Boden; Möbel gehen nach dem Schließen sofort in die Platzierung (bestehender Umriss) | Am Büro-PC bleibt Lieferung ins Lager (FAHRPLAN-Absprache). Höchstens 2 Eimer/Pakete gleichzeitig (bestehende Spielstand-Regel) |
| Streichen | HF2: Rolle eintauchen, über die Fläche ziehen; Farbe überdeckt andere Oberflächen (Q22) | unverändert vorhandene Mechanik (eintauchen, mit der Maus Bahnen ziehen); **neu**: Farbe überdeckt Fliesen | HF2-Zonenauswahl und 3×3-Rolle **nicht** übernommen (Absprache 24./25.11.: Streichen von Hand) – siehe offene Fragen |
| Wandfliesen | HF1: Paket 10 Fliesen, auf den Boden stellen, je Fliese ein Wandabschnitt, „nur ein Abschnitt auf einmal“ (Q5, Q25) | Paket (10) in der Nähe (≤ 3,2 m), mit freien Händen auf ein Wandstück schauen, **LMB halten 1,2 s** (Ladering) → Wandstück gefliest, 1 Fliese weniger | HF1 nimmt die Fliese erst vom Stapel und setzt sie mit Rechtsklick; hier wie beim Bodenverlegen „Paket in der Nähe“ (bestehende Absprache). Halte-Dauer 1,2 s: eigene Festlegung (in HF nicht dokumentiert). 3 Sorten (Weiß 40 €, Mint 45 €, Kobalt 45 €), Textur = Küchenfliesen, eingefärbt |
| Schrubben | HF1/HF2: LMB halten auf dem Fleck, er verschwindet; Flecken auf Boden, Wänden (Q1, Q7, Q10, Q11) | Mit dem **Tuch** (E nehmen) auf Schmutz an Wand/Boden schauen, **LMB halten** → Fleck verblasst, nach **2,5 s** weg, Bürstgeräusch, „Ding“ am Ende; Loslassen oder Wegschauen hält an (Fortschritt bleibt) | Dauer 2,5 s eigene Festlegung. Kein Spray-Perk (in HF2 Perk). Tischflecken bleiben beim bestehenden Kreiswischen (Absprache) |
| Müllsack | HF2: Müll anklicken → in den Sack; voller Sack muss in eine Tonne; Sack kann geworfen werden (Q10, Q11) | Sack in der Putzkammer (E), **LMB auf Müll** → hinein (zeigt „x of 6“, Sack wird sichtbar dicker), voll → nimmt nichts mehr; **E an der Tonne** (Putzkammer) leert ihn; oder **werfen** (RMB, Wurfsystem) – landet er auf/in der Tonne, ist er leer und zurück am Platz | Kapazität 6 eigene Festlegung. Sack mit Inhalt kann nicht zurückgelegt werden (erst leeren). Müll: Papier, Dose, Flasche; Gäste lassen beim Gehen mit 30 % Wahrscheinlichkeit etwas liegen |
| Fenster putzen | HF2: mit dem Tuch ans Fenster, **LMB halten und alle Flecken überstreichen** (Q11) | Drei Fenster in der Vorderwand (neu). Tuch, Blick aufs Glas, **LMB halten**, mit dem Blick über den Schmutz fahren; was der Lappen (Radius 14 cm) überfährt, wird sauber; bei 97 % ist das Fenster ganz sauber („The window is clean“, Ding) | Die Fenster gab es im Spiel nicht: neu als Holzrahmen mit Blick auf eine gemalte Straße (keine neuen Dateien). Sie werden jeden Tag etwas staubig (25 % der Zellen) |
| Startzustand | HF: Häuser starten verdreckt (Q15) | **Neue** Restaurants starten mit 8 Wand- + 5 Bodenschmutzflecken, 10 Müllteilen, Fenstern ~70 % schmutzig; jeden neuen Tag +2 Wandflecken | **Bestehende Spielstände** bekommen keinen Schmutz, ihre Fenster sind sauber, der Müllsack wird ergänzt |
| Wirkung | HF: Sauberkeit gehört zur Auftragsbewertung | Schmutz, Müll und Fenster zählen in die Bewertung „clean“ (wie Bodenflecken: Fleck/Müll je ½, Fenster bis 1) | eigene Gewichtung, in `RULES.restore.dirt` |

Alle Werte stehen in `RULES.restore` (restaurant.js).

## 2. Geänderte Dateien
- `restaurant.js`: RULES.restore, LOOK.tile, Arten `tiles` und `bag` (Werkzeug), Aktionen `buyLookHere`, `tile`, `scrub`, `bagTrash`, `emptyBag`, `wipeWindow`, Startschmutz/Tageswechsel/Müll beim Gehen, Zielerkennung (Schmutz, Müll, Fenster), Darstellung (Schmutz, Müll, Tonne, Fenster, Sack), Tablet (Tab, Anzeige, Direktkauf), Spielstand-Prüfung, Controls-Zettel, Test-Hooks.
- `index.html`: Material für Wandfliesen.
- `tests/restore/`: 20 Abnahmetests.

## 3. Testergebnis (selbst ausgeführt, Electron headless)
`node tests/restore/acceptance.js` → **20 PASS / 0 FAIL**
`node tests/carry/acceptance.js` (Regression Werfen) → **29 PASS / 0 FAIL** (nach Korrektur T6)

| Test | Ergebnis | Messwert |
|---|---|---|
| RS-0 Startschmutz | PASS | 8 Wand, 5 Boden, 10 Müll, Fenster 64–77 % |
| RS-1.1/1.2 Tab öffnet/schließt, Anzeige unten rechts | PASS | echtes Tastatur-Ereignis „Tab“ |
| RS-1.3 Möbel im Tablet → Platzierung | PASS | Umriss aktiv nach Schließen |
| RS-1.4 Farbe im Tablet → steht vor dem Koch | PASS | |
| RS-2.1 Fliesen | PASS | „Tile this wall panel (10 left)“, Wandstück `tile:white`, sichtbar, Textur |
| RS-2.2 Streichen über Fliesen | PASS | |
| RS-3.1 Schrubben | PASS | nach 1,25 s halb (0,50), nach 2,5 s weg, Geräusche |
| RS-3.2 Loslassen stoppt | PASS | Rest 0,80 |
| RS-3.3 ohne Tuch nichts | PASS | |
| RS-4.1–4.4 Müllsack | PASS | 1 im Sack; voll bei 6; E an der Tonne leert; Wurf mit Ladung 0,39 aus 2 m in die Tonne leert, Sack zurück |
| RS-5.1/5.2 Fenster | PASS | Blick aufs Glas wischt; ganz gewischt → 0 % |
| RS-6.1 Bewertung | PASS | clean 0 → 1 nach Aufräumen |
| RS-7.1 Neuer Tag | PASS | +2 Wandflecken, Fenster 17–25 % |
| RS-8.1 Speichern/Laden | PASS | Schmutz, Müll, Fenster identisch |
| RS-8.2 Alter Spielstand | PASS | kein Schmutz, Fenster sauber, Sack ergänzt |

Sichtprüfung (Screenshots): Tablet mit Shop/Fliesen-Seite, Anzeige unten rechts, gefliestes Wandstück, Fenster mit Schmutz, Müll auf dem Boden, Sack in der Hand.

## 4. Korrekturen während der Prüfung
| # | Befund | Korrektur |
|---|---|---|
| K1 | Schmutz an der Wand sah aus wie schwarze Tinte | heller, brauner, transparenter |
| K2 | E an der Tonne zeigte „Put the trash bag back“ (Ablageplatz daneben) | volle Säcke kann man nicht zurücklegen; Leeren hat Vorrang und braucht den Blick zur Tonne |
| K3 | Sack in der Hand unsichtbar (hinter der Kamera) bzw. danach riesig mitten im Bild | kleiner, vor dem Koch unten im Bild |
| T6 | Regression AK-5.3 (Gast treffen) schlug fehl: Der Testwurf kam flach von hinten und traf die Stuhllehne (Physik korrekt, Testaufbau falsch; vorher nur zufällig bestanden) | Testwurf von hinten in Kopfhöhe über die Lehne; 3/3 Treffer |
| T1–T5 | Testfehler (Blickrichtung, Objektreferenz statt Wert, Zustand aus Vortests, Kamera-Frame fehlte) | Tests korrigiert, `debugReset` räumt Tablet, Möbel-Umriss und Werkzeuge mit auf |

## 5. Nicht prüfbar / offen
| Punkt | Status |
|---|---|
| Echte Maus mit Pointer-Lock (LMB halten, Blick schwenken) | headless nicht prüfbar – dieselben Funktionen sind getestet. **Bitte von Hand testen**: Tuch nehmen, Fenster, LMB halten und mit der Maus über das Glas schauen |
| Klang | nicht prüfbar, nur Auslösung |
| Mint-Fliesen | Tönung im Bild schwach erkennbar (Küchenfliesen-Textur ist gelblich) – ggf. eigene Fliesentextur nötig |
| Mehrspieler | existiert nicht; alle Zustandsänderungen laufen über `act()` und sind idempotent (Fensterzellen) |
| Offene Designfragen | (1) Soll Streichen wie HF2 mit Zone + 3×3-Rolle werden statt Bahnen von Hand (widerspricht Absprache 24./25.11.)? (2) Sollen auch Küchen-/Lagerwände streich-/fliesbar werden (bisher nur Gastraum)? (3) Fliesen auch auf den Boden (wie HF)? (4) Kapazität 6, 2,5 s Schrubben, 1,2 s Fliesen ok? (5) Sollen Fenster an den gewählten Stellen bleiben? |


## 6. Nachtrag 27.11.2026 – Entscheidungen der Auftraggeberin (alle „ja“) umgesetzt
| Frage | Umsetzung | Test |
|---|---|---|
| Streichen wie HF2 | Mit der Rolle zwei Klicks auf eine Wand markieren den Bereich (heller Rahmen, darf über mehrere Wandstücke derselben Wand gehen). Danach LMB halten: Die Rolle folgt dem Blick und malt nur innerhalb des Bereichs. **R** oder Mausrad wechselt kleine/große Rolle (≈ 1 / 3×3 Felder à 20 × 25 cm). F löscht den Bereich. Teilweise gestrichene Wandstücke bleiben so und werden gespeichert; ab 97 % gilt das Wandstück als ganz gestrichen. Farbverbrauch: 1 Eintauchen ≈ 210 Felder (≈ 1 Wandstück wie bisher). Ersetzt die Absprache „Bahnen von Hand“ | RS-9.1–9.4 PASS (nur im Bereich gemalt, groß 16 vs. klein 4 Felder, ganz → Farbe übernommen, Speichern) |
| Küche und Lager streichen/fliesen | Neue Wandstücke: Küche (Rückwand, Vorderwand, Außenwand, Barseite) und Lagerraum (4 Wände). Zählen nicht in die Gäste-Atmosphäre | RS-10.1 (Küche gefliest, Mint), RS-10.2 (Lager gestrichen) PASS |
| Bodenfliesen | Neue Böden: Schachbrett (60 €), Terrakotta (55 €), weiße Fliesen (55 €) – gekauft wie Dielen, verlegt mit dem Gummihammer; auch in Küche und Lager | RS-10.3 PASS (Schachbrett in der Küche) |
| Fenster-Positionen | bleiben | – |
| Eigene Fliesentextur | Fliesen werden im Spiel gezeichnet (keine Bilddatei): Wand 15-cm-Fliesen mit Fugen, eingefärbt; Böden in drei Mustern. Mint ist jetzt deutlich grün (#9ee5bc) | RS-10.4 PASS |

**Gesamt:** `tests/restore` 28/28 PASS, `tests/carry` 29/29 PASS (Regression).
**Gefunden und behoben:** Beim Streichen in der Farbe, die das Wandstück schon hatte, entstand eine leere Teilfläche → wird jetzt abgelehnt. Tests nutzten dieselbe Wand mit derselben Farbe → Farben getrennt.
**Hochladen ins GitHub-Repo:** nicht möglich – die Sitzung hat nur Lesezugriff (`git push`: „no authorization_token“). Siehe Antwort.

> **Nachtrag 27.11.2026:** Streichen und Fliesen wurden auf Wunsch auf House Flipper 1 umgestellt (Taste halten, das ganze Wandstück wird Bahn für Bahn bzw. Reihe für Reihe fertig; kein Bereich mit zwei Klicks, keine 3×3-Rolle mehr, die große Rolle ist schneller). Die Tests RS-2.1, RS-9.1, RS-9.2, RS-9.4, RS-10.1 und RS-10.4 sind entsprechend angepasst.
