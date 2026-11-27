# Spezifikation: Tragen, Gewicht und Werfen für Hot Pot Go (Version 1)

Status: verbindlich für die Umsetzung. Alle Spielwerte stehen hier. Codex trifft **keine** Designentscheidungen.
Grundlage: `IST_STAND.md`, `../FAHRPLAN.md` (Absprachen, insbesondere „Tasten" vom 25.11.2026), R.E.P.O.-Analyse im Bericht.

## 0. Leitlinien
1. **Bestehende Steuerung bleibt unverändert.** LMB halten/loslassen, Mausrad dreht, E für Werkzeuge, F, Halten mit Ladering für große Dinge. Neu ist nur die **rechte Maustaste, solange etwas mit der LMB gehalten wird**. Dort ist sie heute ohne Funktion.
2. Restaurant statt Horror: Werfen ist ein **Komfort- und Spaßwerkzeug** (Gemüse in den Topf, Schüssel Richtung Spüle), kein Kampfsystem. Kein Wertverlust, kein Zerbrechen. Die bestehenden Folgen (schmutzig, verschüttet) gelten weiter.
3. Neue Zustandsänderungen laufen über `act()` (Mehrspieler-Vorbereitung laut FAHRPLAN). Physik bleibt in der Darstellung.
4. Spieltexte sind Englisch (wie im Spiel), Doku ist Deutsch.

## 1. Konfiguration (`RULES.carry` in restaurant.js)
```js
carry: {
  mass:  { potato: 0.2, carrot: 0.2, onion: 0.2, sausage: 0.15, bowl: 0.4, dirty: 0.4, stew: 0.9,
           parcel: 3, paint: 4, boards: 6, prop: 1 },            // kg; prop = kleine Deko (heldProp)
  speed: { light: 1, parcel: 0.9, paint: 0.85, boards: 0.8, chair: 0.85, prop: 0.75, furniture: 0.75, table: 0.7 },
  noSprint: ['prop', 'furniture', 'table'],                      // prop hier = großes Ding (movingProp)
  throwKinds: ['potato', 'carrot', 'onion', 'sausage', 'bowl', 'dirty'],   // ganz oder geschnitten
  throwMin: 2, throwMax: 6,       // m/s bei Ladung minCharge..1 (linear über 0..1, siehe 3.3)
  lift: 8,                        // Grad über der Blickrichtung
  chargeTime: 0.7, minCharge: 0.15, cooldown: 0.4,
  hitPatience: 0.1,               // Geduldsabzug eines getroffenen Gastes
  maxFlying: 12,
  landSound: 0.5                  // m/s Aufprall ab dem das Landegeräusch spielt
}
```
Keine dieser Zahlen darf an anderer Stelle im Code wiederholt werden.

## 2. Gewicht und Tragegeschwindigkeit
**Entfällt** (Entscheidung der Auftraggeberin vom 27.11.2026: „außer das mit dem Gewicht“). Alle Körper behalten `mass: 1`, das Lauftempo ändert sich beim Tragen nicht.

## 3. Werfen
- 3.1 **Voraussetzung:** Ein Gegenstand der Art `throwKinds` wird **mit gedrückter LMB** gehalten (`holdInfo()` wahr, `carried()` gesetzt). Kein PC-Bildschirm, keine Pause, keine laufende Koch-Tätigkeit, kein gehaltenes Deko-/Möbelstück.
- 3.2 **Eingabe:** RMB drücken startet das Laden. Der bestehende Ring (`.hp-ring`) füllt sich linear über `chargeTime`, Ladung = min(1, t/chargeTime). RMB loslassen → Wurf mit dieser Ladung. Liegt die Ladung unter `minCharge`, passiert nichts, der Gegenstand bleibt gehalten. LMB loslassen während des Ladens → Laden abbrechen, dann normales `letGo` wie heute. Esc/Pause bricht das Laden ab.
- 3.3 **Geschwindigkeit:** |v| = throwMin + (throwMax − throwMin) · Ladung, also 2,0 m/s bei Ladung 0 und 6,0 m/s bei Ladung 1. Richtung = Kamerablick, in der vertikalen Ebene um `lift` = 8° angehoben (Pitch max. 89°). Läuft der Koch, wird seine aktuelle horizontale Geschwindigkeit addiert; im Stand gilt nur die Formel.
- 3.4 **Aktion:** `act('throw', { dir: [x,y,z], charge })`. Gibt false zurück und ändert nichts, wenn: kein Gegenstand getragen wird; die Art nicht in `throwKinds` steht; `dir` keine 3 endlichen Zahlen mit Länge 0,99…1,01 sind; `charge` keine endliche Zahl in [minCharge, 1] ist; seit dem letzten Wurf weniger als `cooldown` Spielsekunden vergangen sind. Bei Erfolg: Der Gegenstand verlässt die Hand (`state.carry = null`, `at = 'falling'`), die Darstellung startet den Körper am aktuellen Schwebepunkt mit der Geschwindigkeit aus 3.3. Startet der Körper innerhalb eines Hindernisses, gilt dieselbe Korrektur wie in `letFall`.
- 3.5 **Landung:** Es gelten unverändert die Regeln von `landed()`: saubere Schüssel auf dem Boden → schmutzig; geschnittenes Gemüse im Topf → hinzugefügt. Eine geworfene Schüssel gilt nie als serviert, da nur `stew` serviert wird und `stew` nicht werfbar ist.
- 3.6 **Vorschau:** Während des Ladens zeigt ein flacher Ring (Durchmesser 0,25 m, Farbe wie der Ladering, ohne Schatten) den vorhergesagten Landepunkt. Berechnung: ballistisch mit Schwerkraft −9,82, Schritt 1/60 s, Start am Schwebepunkt. Endet am ersten Punkt mit y ≤ Oberkante des darunterliegenden Hindernisses bzw. y ≤ 0, oder an einer Wand (dann am Wandfuß). Höchstens 180 Schritte.
- 3.7 **Hinweise:** Solange ein werfbarer Gegenstand gehalten wird, hängt die Zeile über der Hinweisleiste (`.hp-carry`, „Carrying …“) „   ·   right mouse: Throw“ an, beim Laden „let go of the right mouse button to throw“. Eine laufende Kurzmeldung (`say`) hat wie bisher Vorrang. Der Controls-Zettel im Pausenmenü hat die Zeile „Right mouse, while holding – Throw it (hold longer to throw further): vegetables, sausages, empty bowls“.
- 3.8 **Start an der Wand:** Steht der Koch so dicht an einer Wand, dass der Schwebepunkt hinter ihr liegt, startet ein Wurf auf seiner Seite der Wand: Strahl vom Koch zum Schwebepunkt, Start 3 cm vor dem ersten Hindernis.

## 4. Physik
- 4.1 **Raumgrenzen:** Alle begehbaren Bereiche (Gastraum inklusive Erweiterung, Küche, Lager, Büro, Kammer) sind ringsum von statischen Wandkörpern mit mindestens 0,2 m Dicke und 3,9 m Höhe umschlossen. Dazu kommt eine Decke bei y = 3,85. Türöffnungen bleiben offen. Die Wände werden aus den bestehenden Raumgrenzen abgeleitet, keine neuen Zahlen. Insbesondere bekommt die Vorderwand einen Körper.
- 4.2 **Stapeln:** Solange mindestens ein Körper fällt, sind alle abgelegten Gegenstände (`at` = surface/board/pass/table/dock) im Umkreis von 3 m um einen fallenden Körper als statische Box in ihrer Modellgröße im Physikweltraum. Sie werden entfernt, sobald nichts mehr fällt. Eine Neuberechnung findet nur statt, wenn sich die Menge ändert.
- 4.3 **Tunneln:** Geworfene Körper werden mit Schrittweite 1/120 s und höchstens 8 Teilschritten pro Frame simuliert. Bei 6 m/s darf kein Körper durch einen Tisch oder eine Wand dringen (AK-4.3, AK-4.1).
- 4.4 **Eigene Hand:** Der Werfer wird nie getroffen und blockiert den Wurf nicht. Der Koch hat keinen Physikkörper.
- 4.5 **Figuren:** Solange ein **geworfener** Körper fliegt, haben Gäste, Kellner und Putzhilfe je einen kinematischen Quader (0,5 × 1,7 × 0,5 m, Mitte auf Hüfthöhe 0,85 m), der ihrer Position folgt. Trifft ein geworfener Körper erstmals einen Gast in den Phasen `ready` (will bestellen) oder `waiting` (wartet aufs Essen) – den Phasen, in denen `patience` sinkt (restaurant.js:887/890) –, sinkt dessen `patience` einmalig pro Wurf um `hitPatience` (nicht unter 0), und `say('Hey! Watch it!')` erscheint. Der Gegenstand prallt ab und landet normal. Kellner und Putzhilfe: nur Abprall.
- 4.6 **Grenze:** Fliegen mehr als `maxFlying` Körper, wird der älteste sofort an seiner aktuellen Position über `landed()` abgelegt.
- 4.7 Bestehendes bleibt: Sturz ohne Wurf (`letFall`), Aufrecht-Landen der UPRIGHT-Arten, Ablage nach Stillstand oder 5 s, Rettung unter y < −2.

## 5. Akustisches Feedback (synthetisiert mit dem bestehenden `sound()`-Hilfsmittel, keine neuen Dateien)
| Name | Wann | Klang |
|---|---|---|
| pick | Ein kleiner Gegenstand oder ein Deko-Stück kommt per LMB in die Hand | kurzes, weiches Klopfen, 60 ms, leise (≈ 40 % des Hackgeräusches) |
| throw | Erfolgreicher Wurf | gefiltertes Rauschen, 180 ms, Lautstärke ∝ Ladung |
| land | Erster Bodenkontakt eines geworfenen oder fallenden Körpers mit Aufprallgeschwindigkeit ≥ `landSound` | Klopfen wie knockSound, Lautstärke ∝ Aufprall/6 (max. 1), entfernt leiser (wie `nearChef`) |
Das bestehende Plätschern beim Verschütten bleibt.

## 6. Test-Schnittstellen (im Rückgabeobjekt von `build()` in restaurant.js, nur für Tests)
| Hook | Verhalten |
|---|---|
| `debugReset()` | bricht Laden, Halten und Verschieben ab; entfernt alle Gegenstände der Arten potato/carrot/onion/sausage/bowl/dirty/stew/parcel/paint/boards in hand/falling/surface samt Körpern; setzt den Schüsselstapel auf seine volle Größe und die Abklingzeit zurück |
| `debugGive(kind)` | legt einen neuen Gegenstand der Art in die Hand, als würde er mit LMB gehalten (`holdInfo()` wahr); parcel mit leerem `goods`, paint/boards mit Standardfeldern |
| `debugGiveCut(kind)` | wie `debugGive`, aber fertig geschnitten (`isCut` wahr, mittlere Qualität 0,8) |
| `debugCarry()` | `null` oder `{ kind, throwable }` |
| `debugThrow(charge)` | wirft auf **demselben Weg wie die Eingabe** (`act('throw', {dir: Kamerablick, charge})` + Körperstart), Rückgabe wie act |
| `debugFlying()` | `[{ id, v: [x,y,z], p: [x,y,z] }]` aller fallenden Körper |
| `debugPreview(charge)` | vorhergesagter Landepunkt `[x,y,z]` für die aktuelle Blickrichtung |
| `debugCharge(on)` | `true`: wie RMB drücken; `false`: liefert die aktuelle Ladung und bricht ohne Wurf ab |
| `debugSounds(on)` | `true`: zeichnet Namen gespielter Geräusche aus Abschnitt 5 auf; `false`: liefert das Array und stoppt |
| `debugHitGuest()` | richtet einen wartenden Gast ein (wie `debugOrder`), stellt den Koch 2 m davor mit Blick auf seine Brust, wirft eine Kartoffel mit passender Ladung, simuliert bis zur Landung; liefert `{ before, after, landed }` |
| `debugSaveLoad()` | speichert den Zustand (`snapshot`) und lädt ihn sofort im selben Fenster; `true` bei Erfolg |
| `debugRules.carry` | die Konfiguration aus Abschnitt 1 |

## 7. Bewusst nicht umgesetzt (Entscheidungen)
| R.E.P.O.-Mechanik | Entscheidung | Grund |
|---|---|---|
| Greif-Strahl mit Federkraft, Distanz per Mausrad | nein | Mausrad dreht bereits; kinematisches Halten ist präziser fürs Kochen |
| Stärke-Upgrades, Gegenstände zu schwer zum Heben | nein | Gewicht wirkt nur auf Tempo, kein Blockieren |
| Wertverlust / Zerbrechen | nein | Folgen über schmutzig/verschüttet existieren schon |
| Spieler greifen, Tumble-Grab | nein | passt nicht ins Restaurant, Griefing |
| Gemeinsames Tragen schwerer Dinge, Fangen, Netz-Ownership | zurückgestellt | erst wenn Mehrspieler (Phase 3 Nr. 2) existiert; dann eigene Spezifikation |
| Volle Schüssel werfen | nein | würde Servieren aus der Distanz erlauben (Exploit) |

## 8. Grenzfälle
| # | Fall | Soll |
|---|---|---|
| G1 | RMB ohne gehaltenen Gegenstand / mit Werkzeug | keine Wirkung (bestehende Abbrüche für Schneiden usw. bleiben) |
| G2 | Wurf direkt vor einer Wand (0,5 m) | Gegenstand bleibt im Raum (AK-4.1) |
| G3 | Wurf auf Tisch aus kurzer Distanz bei 6 m/s | kein Durchtunneln (AK-4.3) |
| G4 | Wurf-Spam | Abklingzeit 0,4 s (AK-3.6) |
| G5 | Speichern während des Fluges | Gegenstand fällt nach dem Laden von der gespeicherten Stelle (bestehendes `refall`, AK-9.1) |
| G6 | LMB loslassen während des Ladens | Abbruch + normales Loslassen (AK-10.1 Regression) |
| G7 | Laden, dann Pause (Esc) | Laden abgebrochen, Gegenstand bleibt in der Hand |
| G8 | Mehr als 12 Würfe in kurzer Zeit | ältester Körper wird sofort abgelegt (4.6) |
| G9 | Geworfener Gegenstand landet auf einem anderen | liegt darauf (AK-4.2) |
| G10 | Gast wird getroffen | −0,1 Geduld, einmal pro Wurf (AK-5.3) |

## 9. Performance
- Mittlere Laufzeit von `restaurant.update(1/60)` mit 10 fliegenden Körpern ≤ 2 ms (AK-8.1, gemessen im Self-Test).
- Keine neuen Objekte pro Frame im Vorschau-Pfad: Vektoren werden wiederverwendet.
- Stapel- und Figurenkörper existieren nur, solange etwas fliegt.
