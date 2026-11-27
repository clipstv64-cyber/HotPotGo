> **Stand 27.11.2026:** C1, C3–C7 wurden nicht über Codex, sondern auf Anweisung der Auftraggeberin direkt vom Supervisor umgesetzt (Codex nicht verfügbar). Nachweis: PRUEFBERICHT_IMPLEMENTIERUNG.md.

# Entwicklungsaufträge für Codex – Tragen, Gewicht, Werfen

Reihenfolge verbindlich. Jeder Auftrag ist ein eigener Commit bzw. PR mit dem Präfix `[carry-Cn]`.
Abnahme: Der Supervisor prüft Diff und Spezifikation und führt `node tests/carry/acceptance.js` selbst aus. Die Aussagen des Agenten allein zählen nicht.

## C1 – Konfiguration und Test-Hooks (Grundlage)
**Umfang:** `RULES.carry` exakt nach Spez. §1. Hooks nach Spez. §6: `debugReset`, `debugGive`, `debugGiveCut`, `debugCarry` (Gerüst, siehe C2), `debugFlying`.
Körpermassen nach §2.1 in `letFall` und `propFall`.
**Abnahme:** AK-1.1 PASS. AK-10.1 (Regression) PASS.

## C2 – Gewicht und Tragegeschwindigkeit
**Entfällt** (Entscheidung vom 27.11.2026).

## C3 – Werfen: Aktion, Eingabe, Ladering
**Umfang:** Spez. §3.1–3.5 und §3.7. `act('throw')` mit allen Prüfungen. RMB-Laden in `gameplay.js` mit dem bestehenden Ring, Abbruchfälle G1/G6/G7. Hooks `debugThrow`, `debugCharge`.
**Abnahme:** AK-3.1 bis AK-3.7, AK-5.2, AK-7.1, AK-7.3, AK-10.1 PASS.

## C4 – Physik: Raumgrenzen, Stapeln, Tunneln, Figuren, Obergrenze
**Umfang:** Spez. §4.1–4.6, Hook `debugHitGuest`.
**Abnahme:** AK-4.1.1 bis AK-4.1.8, AK-4.2, AK-4.3, AK-4.4, AK-5.3 PASS.

## C5 – Vorschau des Landepunkts
**Umfang:** Spez. §3.6, Hook `debugPreview`.
**Abnahme:** AK-6.1, AK-5.1 PASS.

## C6 – Geräusche
**Umfang:** Spez. §5, Hook `debugSounds`.
**Abnahme:** AK-7.2 PASS.

## C7 – Performance, Speichern, Dokumentation
**Umfang:** Spez. §9, Hook `debugSaveLoad`. In `docs/FAHRPLAN.md` die Absprache „Tasten" um das Werfen ergänzen (Wortlaut: siehe Spez. §3.7), dazu der Controls-Zettel.
**Abnahme:** AK-8.1, AK-9.1 PASS. Gesamtlauf: **alle** AK PASS.

## Vorlage für die Übergabe an Codex (pro Auftrag)
```
Lies AGENTS.md, docs/carry-system/SPEZIFIKATION.md und docs/carry-system/AUFTRAEGE.md.
Setze ausschließlich Auftrag C<n> um. Führe danach "node tests/carry/acceptance.js" aus
und füge die SUMME-Zeile sowie die Zeilen der für C<n> genannten AK-Tests in deine Antwort ein.
Triff keine Designentscheidungen; offene Fragen gehören in docs/carry-system/FRAGEN.md.
```

## Vorlage Korrekturauftrag
```
[carry-Cn-K<k>] Abweichung: <AK-ID / Spez-§>
Ist: <gemessener Wert / Testzeile / Datei:Zeile>
Soll: <Spezifikationstext>
Nachweis: <Befehl, mit dem der Supervisor es reproduziert hat>
Nur diese Abweichung beheben; danach Gesamtlauf und SUMME-Zeile melden.
```
