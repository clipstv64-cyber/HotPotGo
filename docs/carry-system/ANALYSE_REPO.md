# Analyse: Greifen, Tragen, Bewegen, Ablegen und Werfen in R.E.P.O.

Legende: **[B]** = belegt (Quelle) · **[A]** = eigene Annahme/Ableitung


Legende: **[B]** = belegt (mit Quelle) · **[A]** = eigene Annahme/Ableitung (nicht belegt, z. B. aus Spielbeobachtung, Genrewissen oder Community-Berichten über dekompilierten Code)

### 1.1 Steuerung und Spielerinteraktion
- [B] LMB = Greifen, per Default **Halten**. Loslassen = Fallenlassen. In den Einstellungen auf Toggle umstellbar. RMB halten + Maus bewegen = gehaltenes Objekt rotieren, die Kamera bleibt dabei stehen. Mausrad = Objekt wegschieben/heranziehen. E = Interagieren (Items benutzen). 1/2/3 = Inventarslots. (Q1 keymap.io, Q2 gamerblurb)
- [B] Kein nativer Controller-Support (Q1).
- [B] Kleine Gegenstände lassen sich auf größere legen und als Stapel tragen. Eine Person trägt die Kiste, Mitspieler legen Kleinteile oben drauf (Q3 repogameguide).
- [B] Ducken funktioniert auch beim Tragen, damit kommt man unter niedrige Hindernisse (Q3).
- [A] Das Greifen ist ein „Physik-Strahl" vom Kamerazentrum zum getroffenen Punkt. Das Objekt wird **am Trefferpunkt** gegriffen, nicht am Schwerpunkt. Deshalb pendeln lange Objekte, wenn man sie am Ende greift.
- **Wirkung aufs Spielerlebnis:** Die bewusst „schwammige" Steuerung ist der Kern des Humors und der Spannung. Präzision kostet Aufmerksamkeit, und darauf baut der Horror auf.

### 1.2 Greifdistanz und Positionierung
- [B] Mit dem Mausrad wird der Abstand verändert. Ein naher Abstand hilft auf Treppen, ein ferner schützt Fragiles vor Wänden (Q1).
- [A] Die Startdistanz ist der Abstand zum Trefferpunkt beim Greifen, mit einer festen Minimal- und Maximalgrenze (geschätzt ca. 1–4 m Reichweite). Das Objekt wird über eine Feder-/Dämpferkraft zum Zielpunkt gezogen, es wird nicht kinematisch „angeklebt". Darum kollidiert es weiterhin mit der Welt.
- [A] Schaut der Spieler nach unten, wird der Zielpunkt in den Boden gedrückt. Das erzeugt Stöße und damit Schaden („Crouch-Smash" bei Fragilem, belegt indirekt durch Q4: „careful crouching with these in hand, as they can easily smash against the floor").

### 1.3 Bewegung und Rotation
- [B] Rotation nur, solange RMB gehalten wird. Typische Nutzung: Gemälde durch Türen, Vasen (Q1).
- [B] Der Music-Box-Trap lässt den Spieler beim Halten rotieren, was das Ablegen erschwert (Q5 Fandom Valuables). Das zeigt: Halteeffekte können die Spielerbewegung modifizieren.
- [B] Die Boombox lässt den Spieler beim Halten mit dem Kopf wippen (Q5).
- [A] Die Rotation ist relativ zur Kamera. Beim Loslassen von RMB bleibt die Ausrichtung relativ zum Spieler erhalten.

### 1.4 Gewicht und Größenunterschiede
- [B] Valuables haben Größenklassen (Tiny, Small, Medium, Big, Wide, Tall, Very Tall) und Masse, z. B. Tiny 0,5, Guitar 3, Flamethrower 4 (Q5).
- [B] Der Strength-Stat bestimmt, was man heben kann. Schwere Objekte brauchen mehrere Spieler oder Upgrades (Q6 GamesRadar, Q7 GameRant). Upgrades kauft man im Shop.
- [B] Tipp der Quelle: Schweres zuerst anheben statt zu ziehen, sonst kippt es vom Tisch (Q6). Ein zu schweres Objekt wird also nicht „verweigert", sondern hängt durch oder schleift.
- [B] Mehrere Spieler können gemeinsam ein Objekt greifen, ihre Kräfte addieren sich (Q6/Q7: „ask one or two teammates").
- [A] Es gibt keinen harten Gewichtsblock. Die Haltekraft ist begrenzt (abhängig von Strength), deshalb folgt ein schweres Objekt nur träge und sinkt ab.
- [B] Mit genug Stärke lassen sich auch Monster greifen. Es gibt Stärke-Schwellen pro Monster (Q7, Q8 Fandom Monsters).

### 1.5 Physik und Kollision, Zerbrechlichkeit
- [B] Wertverlust bei Stößen: Jeder Valuable hat eine Schadensstaffel, z. B. „0/2/5/8" oder „0/20/40/60" (Q5). [A] Das sind vier Aufprall-Intensitätsstufen (keine/leicht/mittel/schwer) mit abgezogenem Betrag.
- [B] Glas- und Mineralobjekte sind sehr fragil (Q4).
- [B] Ein „Indestructible Drone" verhindert direkten Wertverlust, skriptbasierte Verluste bleiben aber bestehen. Beispiel: Beim Cocktail kostet verschütteter Inhalt etwa 500 $ (Q5).
- [B] Traps sind Objekte, die Lärm machen oder Effekte auslösen, wenn man sie greift, nach einem Timer oder bei Schaden. Der Timer läuft nur beim Halten und wird beim erneuten Greifen nicht zurückgesetzt (Q5). Das ist ein gutes Beispiel für Anti-Exploit-Design.
- [B] Valuables als Waffe: Objekte mit maxDamage ≥ 30 betäuben große Gegner (Q5, Q8).

### 1.6 Wurfmechanik
- [A] Es gibt keine eigene Wurftaste. Der „Wurf" ist das Loslassen eines Objekts, das gerade schnell bewegt wird: Es behält seine Geschwindigkeit (Schleudern durch Kameraschwenk oder Laufen). Strength erhöht die erreichbare Geschwindigkeit. Belegt ist nur, dass Strength das Werfen von Monstern ermöglicht (Q7, Q9 Dotesports: „throw monsters off the map").
- [B] Mit dem Tumble-Grab-Update können Spieler auch im Ragdoll-Zustand greifen, sogar Levelgeometrie (Kletterei). Das ist an Ausdauer gekoppelt. UI-Feedback: Bildschirmrand wechselt von rot auf gelb, sobald greifbar (Q10 PC Gamer).

### 1.7 Interaktion mit anderen Spielern
- [B] Spieler können andere Spieler greifen. Mods färben den Strahl dafür eigens ein (Q11 Thunderstore DynamicRepoGrabBeam). Das bestätigt, dass Spieler greifbar sind.
- [B] Kooperatives Tragen und Stapeln (Q3, Q6).
- [A] Griefing ist möglich: Mitspieler wegziehen, Objekte aus Händen „wegschlagen" (man kann ein Objekt greifen, das ein anderer hält).

### 1.8 Multiplayer-Synchronisation
- [A] Unity + Photon PUN (Community-Wissen, nicht amtlich belegt). Physikobjekte werden über Ownership-Transfer synchronisiert: Wer greift, wird Owner/Simulator. Bei mehreren Greifern bleibt der Host maßgeblich.
- [A] Bekannte Symptome laut Spielberichten: Jitter bei hohem Ping, Objekte „ploppen" beim Ownership-Wechsel, Schaden durch Desync-Korrekturen. **Nicht verifiziert.**

### 1.9 Visuelles und akustisches Feedback
- [B] Sichtbarer Greifstrahl (Beam). Mods verändern seine Farbe nach Masse oder Fragilität, das Original hat also einen einheitlichen Strahl (Q11).
- [B] Bildschirmrand-Indikator beim Tumble-Grab (Q10).
- [B] Trap-Geräusche locken Monster an, Noise-Range 5–60 (Q5).
- [B] Bei Wertverlust erscheint ein schwebender Geldbetrag. [A] Dazu kommen Splitter- und Bruchsounds.

### 1.10 Sonderfälle, Fehlerquellen, Exploits
| # | Fall | Status |
|---|---|---|
| E1 | Wand-/Deckenklettern per Tumble-Grab, durch Ausdauer begrenzt | [B] Q10, vom Entwickler beabsichtigt |
| E2 | „Butt physics": Ragdoll-Körper als Waffe | [B] Q10 |
| E3 | Stapeln zum Massentransport | [B] Q3 |
| E4 | Objekte in Geometrie drücken, sodass sie durchclippen oder wegkatapultiert werden | [A] typisch für federbasierte Grabs |
| E5 | Prop-Surfing: auf einem gehaltenen Objekt stehen und sich hochheben | [A] Genre-typisch, in R.E.P.O. nicht belegt |
| E6 | Trap-Timer zurücksetzen durch Loslassen und erneutes Greifen | [B] verhindert, Timer wird nicht zurückgesetzt (Q5) |
| E7 | Kein Fall-/Stoßschaden bei gehaltenem Objekt durch Aufheben direkt vor dem Aufprall | [A] unbekannt |

### 1.11 Stärken und Schwächen (Bewertung)
- **Stärken:** emergenter Koop, Physikkomik, hohe Fehlerkosten erzeugen Spannung, wenige Tasten.
- **Schwächen [A]:** Präzisionsablage ist frustrierend (keine Snap-Hilfe), Netzwerk-Jitter, Griefing durch Mitspieler, Kamera-Schleudern ist unintuitiv als Wurf, keine Controller-Unterstützung.

### Quellen
- Q1 https://keymap.io/controls/repo/
- Q2 https://gamerblurb.com/articles/repo-controls-guide
- Q3 https://repogameguide.com/guides/repo-game-controls-complete-keybinds-guide
- Q4 https://dotesports.com/indies/news/r-e-p-o-valuables-list-price-and-all-effects
- Q5 https://repo-2025horror.fandom.com/wiki/Valuables
- Q6 https://www.gamesradar.com/games/horror/repo-strength/
- Q7 https://gamerant.com/repo-strength-upgrades-needed-for-every-monster/
- Q8 https://repo-2025horror.fandom.com/wiki/Monsters
- Q9 https://dotesports.com/indies/news/r-e-p-o-strength-chart
- Q10 https://www.pcgamer.com/games/horror/repo-devs-are-adding-a-new-mechanic-thatll-let-you-grab-things-while-tumbling-and-more-importantly-kill-things-with-butt-physics/
- Q11 https://thunderstore.io/c/repo/p/REPOWorkshop/DynamicRepoGrabBeam/

