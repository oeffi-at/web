# Design-Tokens

Farben, Schatten, Schrift und Linienfarben haben eine Quelle: `design/tokens/`. Daraus entstehen die Dateien der Website und das Theme der Android-App.

| Datei | Inhalt |
| --- | --- |
| `design/tokens/base.json` | Schrift, Linienfarben |
| `design/tokens/color.light.json`, `color.dark.json` | Farben und Schatten für hell und dunkel, dieselben Namen in beiden. Gelten für Website und App |
| `design/tokens/scale.json` | Textstile, Abstände und Radius-Stufen der Website |
| `design/tokens/app/` | Textstile, Abstände und Radien der App |
| `design/tokens/material.json` | welche Farbe, Schrift und Form welche Rolle in Material 3 bekommt |
| `src/routes/tokens.css` | erzeugt: CSS-Variablen, eingebunden in `layout.css` |
| `src/lib/tokens.ts` | erzeugt: Linienfarben und dunkle Farben für Code ohne CSS (Badges, Karte, Share-Bilder) |
| `design/android/OeffiTokens.kt` | erzeugt: Theme für Jetpack Compose |

## Einen Wert ändern

1. Wert in `design/tokens/` ändern. `$description` hält fest, wofür die Farbe da ist.
2. `pnpm tokens` ausführen und die erzeugten Dateien mitcommitten.

`pnpm test` schlägt an, wenn die erzeugten Dateien nicht zur Quelle passen oder eine Farbe nur in einem der beiden Themes steht. Eine neue Farbe braucht zusätzlich einen Eintrag im `@theme`-Block von `layout.css`, damit Tailwind Klassen wie `bg-…` dafür kennt.

## Gestaltungsregeln

- Knöpfe, Links und Ausgewähltes sind fast schwarz (`primary`, `muted`). Farbe tragen nur Linien und Meldungen, Rot nur akute Störungen.
- `text-link` unterstreicht von selbst, weil Links dieselbe Farbe wie Text haben. In reinen Linklisten wie der Fußzeile `no-underline` setzen.
- Karten haben einen weichen Schatten statt eines Rahmens: `panel` mit Innenabstand, `panel-flush` für Listen, deren Zeilen ihren Abstand selbst mitbringen. Karten in einer Karte haben weder Rahmen noch Schatten. `panel-large` (Radius 34, Abstand 21) ist die Hülle für mehrere Karten, etwa die rechte Spalte der Startseite, und macht die inneren von selbst flach. Was über der Seite schwebt, bekommt `shadow-floating`.
- Abstände und Rundungen folgen dem Goldenen Schnitt: 3, 5, 8, 13, 21, 34 px. Ineinander liegende Flächen laufen parallel: Radius außen − Innenabstand = Radius innen. Eine Karte (21) mit 8 Innenabstand enthält Flächen mit 13, ein Umschalter (13) mit 5 Innenabstand Segmente mit 8.
- Umgekehrt gilt für alles Runde, das in einer runden Ecke liegt, etwa ein Knopf oder der Hinweis auf einer Karte: Abstand zu beiden Rändern = Radius außen − Radius innen. Nur so ist der Abstand auch schräg zur Ecke gleich groß. Bei Kapseln zählt die halbe Höhe als Radius. In einer Ecke mit 34 sitzt ein Hinweis mit 26 Höhe also 21 vom Rand, ein Knopf mit 48 Höhe 10 vom Rand. Hier geht die Rundung den festen Stufen vor. In der App rechnet das `cornerInset`.
- Karten haben innen 21 px (`p-5`), Zeilen in Karten 13 px oben und unten und 21 px seitlich (`px-5 py-3`). Dafür gibt es `1` (5), `2` (8), `3` (13), `5` (21) und `8` (34). `4`, `6`, `7` und `10` lehnt `pnpm test` bei Innenabständen und Lücken ab. Größen von Symbolen und Knöpfen (`size-4`, `h-11`) sind davon nicht betroffen.
- Bedienelemente direkt auf der Seite (Filter, Suchfelder, runde Knöpfe) sind weiß mit Schatten: `bg-control shadow-control`. In Karten und Dialogen werden sie von selbst zu `surface-inset` ohne Schatten. `muted`, das dunklere Beige, tragen nur Segmentschalter, die aktive Navigation und Platzhalter.
- Akute Störungen liegen auf `acute-surface` mit `acute-border`, nicht auf einem durchscheinenden `destructive`: auf Creme wirkt das bräunlich.
- Weiße Zeichen stehen auf den `tile-…`-Farben, nicht auf `destructive`: das ist im dunklen Theme eine helle Textfarbe.

## Symbole

Website und App verwenden [Lucide](https://lucide.dev) (ISC). Die Zuordnung steht in `src/lib/navItems.ts`, `src/lib/lineModes.ts` und `src/lib/noticeGroups.ts`.

- Normal stehen Symbole nur als Linie.
- Aktive Menüpunkte und Meldungsarten bekommen mit `icon-tint` eine Füllung in der Farbe des Symbols mit 10 % Deckkraft. Mehr verdeckt bei kleinen Symbolen die Details.
- Offene Formen (Linien, Statistik) bleiben ohne Füllung, in `NAV_ITEMS` mit `openShape` markiert.
- Ganz gefüllt ist nur der Stern bei gemerkten Linien und Haltestellen.

## Wien-Motiv

Himmel, Skyline und Bim im Kopf der Startseite sind `src/lib/components/WienMotiv.svelte`, dieselbe Zeichnung wie in der App. Es fährt ein Flexity. Die Skyline zeigt nur echte Wiener Bauwerke: Rathaus, Votivkirche, Riesenrad, Donauturm und DC Tower, Stephansdom, Karlskirche, Spittelau und den Kahlenberg. Der Dom ist das höchste im Bild, Entferntes ist kleiner und blasser. Die Bauwerke stehen in vier Ebenen hintereinander, nicht auf einer Linie: vorne dunklere Dächer und Parkbäume, hinten die Hügel. Die Häuser dazwischen sind Gründerzeithäuser mit Gesims, Mansarddach und Eckkuppel, keine Kästen. Die Farben des Motivs stehen in der Komponente und werden sonst nirgends verwendet. Das Motiv gibt es nur auf der Startseite und nur für Wien.

## Schriftgrößen auf der Website

Nur benannte Stufen verwenden: `text-xs` (12 px, kleinste Größe), `text-sm`, `text-card-title` (16 px, halbfett, Titel in Meldungslisten), `text-base` und größer, dazu `page-title`, `section-label` und `eyebrow`. Feste Größen in Pixel lehnt `pnpm test` ab.

## Android-App

Die App kopiert `design/android/OeffiTokens.kt` und baut daraus ihr Theme:

```kotlin
val text = OeffiText(inter) // FontFamily mit Inter, bringt die App mit
MaterialTheme(
    colorScheme = if (isSystemInDarkTheme()) OeffiDarkColorScheme else OeffiLightColorScheme,
    typography = oeffiTypography(text),
    shapes = OeffiShapes,
) { … }
```

- Dynamische Farben (`dynamicLightColorScheme`) nicht verwenden, sonst nimmt die App die Farben des Hintergrundbilds an.
- Farben ohne Rolle in Material 3 stehen in `OeffiColors` (Marke, Link, Erfolg, Meldungsarten), Linienfarben in `OeffiLineColors`.
- `error` und `errorContainer` sind akuten Störungen vorbehalten, wie `destructive` auf der Website.
- Weiße Symbole stehen auf den `tile…`-Farben, Schrift und Symbole ohne Kachel in den `notice…`-Farben.
- Paketname: `at.oeffi.app.design` (`PACKAGE` in `scripts/tokens-kotlin.mjs`).

Bausteine heißen in App und Storybook gleich: Linien-Badge, Meldungskarte, Sammelzeile, Statusanzeige, Filter-Pillen, Button.

Website und App haben dieselben Farben. Textstile, Abstände und Radien der App stehen in `design/tokens/app/`. Schatten und Weichzeichnung stehen nicht in der Kotlin-Datei, die baut die App selbst.

`design/tokens/scale.json` beschreibt, was die Website mit Tailwind-Klassen macht, und ändert dort nichts. `pnpm test` vergleicht Abstände, Radien und Überschriften-Stile mit `layout.css` und prüft, dass Schrift auf jeder Material-3-Fläche 4,5:1 erreicht.

## Was nicht dazugehört

- Abfahrtsmonitore zum Einbetten bilden echte Anzeigen nach und haben eigene Farben ([EMBED_STYLES.md](EMBED_STYLES.md)).
- Share-Bilder haben für Grund, Text und Balken eigene Werte (`src/lib/server/og/card.ts`), ebenso die Karte.

## Format

Die Dateien folgen im Aufbau dem Format der [Design Tokens Community Group](https://www.designtokens.org/tr/2025.10/) (`$type`, `$value`, `$description`, Verweise wie `{color.background}`), gelesen mit [Style Dictionary](https://styledictionary.com). Farben und Maße stehen als CSS-Text (`#E31B36`, `0.45rem`) statt in der Objektform der Fassung 2025.10. So bleiben die Werte der Website unverändert.
