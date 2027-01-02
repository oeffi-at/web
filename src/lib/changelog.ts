// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

export interface ChangelogEntry {
  date: string
  title: { de: string; en: string }
  changes: { de: string[]; en: string[] }
  href?: `/${string}`
}

export function newestFirst(entries: readonly ChangelogEntry[]): ChangelogEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date))
}

export interface ChangelogDay {
  date: string
  entries: ChangelogEntry[]
}

/**
 * Einträge desselben Tages bilden eine Station der Zeitleiste (eine Karte),
 * neueste zuerst; innerhalb eines Tages bleibt die Reihenfolge der Liste.
 */
export function groupByDay(entries: readonly ChangelogEntry[]): ChangelogDay[] {
  const days: ChangelogDay[] = []
  for (const entry of newestFirst(entries)) {
    const last = days.at(-1)
    if (last?.date === entry.date) last.entries.push(entry)
    else days.push({ date: entry.date, entries: [entry] })
  }
  return days
}

export function changelogDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T12:00:00Z`))
}

export const changelog: ChangelogEntry[] = [
  {
    date: '2027-01-02',
    title: { de: 'Neues Aussehen', en: 'New look' },
    changes: {
      de: [
        'öffi.at hat neue Farben: warme Cremetöne im hellen und ein warmes Braunschwarz im dunklen Aussehen. Rot steht nur noch für akute Störungen.',
        'Die Startseite zeigt im Kopf die Wiener Skyline mit einer Bim, im dunklen Aussehen bei Nacht.',
        'Meldungsarten sind an neuen Symbolen zu erkennen, Aufzugsmeldungen haben jetzt ein eigenes.',
        'Eingebettete Anzeigen im Stil „öffi.at“ übernehmen die neuen Farben automatisch.',
      ],
      en: [
        'öffi.at has new colours: warm cream tones in light mode and a warm brownish black in dark mode. Red is now used only for acute disruptions.',
        'The header of the home page shows the Vienna skyline with a tram, at night in dark mode.',
        'Notice types have new icons, and lift notices now have their own.',
        'Embedded displays in the “öffi.at” style use the new colours automatically.',
      ],
    },
  },
  {
    date: '2027-01-02',
    title: { de: 'Startseite am Desktop', en: 'Home page on desktop' },
    changes: {
      de: [
        'Auf großen Bildschirmen stehen links die Meldungen und rechts die gewählte Meldung mit allen Details. Ein Klick in der Liste wechselt die Meldung, ohne die Startseite zu verlassen.',
      ],
      en: [
        'On large screens, the notices are on the left and the selected notice with all its details is on the right. Click one in the list to switch notices without leaving the home page.',
      ],
    },
  },
  {
    date: '2027-01-02',
    title: { de: 'Karten folgen der Strecke', en: 'Maps follow the route' },
    changes: {
      de: [
        'Linien verlaufen auf den Karten jetzt entlang von Gleis und Straße statt in geraden Strichen, auch der betroffene Abschnitt einer Störung.',
        'An großen Umsteigeknoten siehst du beim Heranzoomen, welche Linien an welcher Stelle halten.',
      ],
      en: [
        'On the maps, lines now follow tracks and roads instead of straight lines, including the section affected by a disruption.',
        'At large interchanges, zoom in to see which lines stop where.',
      ],
    },
  },
  {
    date: '2027-01-02',
    title: { de: 'Kleine Schrift besser lesbar', en: 'Small text easier to read' },
    changes: {
      de: [
        'Sehr kleine Texte sind jetzt größer, zum Beispiel in der Statistik, bei Hinweisen auf Aufzugsausfälle und in der Navigation auf schmalen Handys.',
      ],
      en: [
        'Very small text is now larger, for example in the statistics, in notes about lifts out of service and in the navigation on narrow phones.',
      ],
    },
  },
  {
    date: '2026-12-31',
    title: { de: 'öffi.at ist umgezogen', en: 'öffi.at has moved' },
    changes: {
      de: [
        'Die Seite für Wien hat eine neue Adresse: öffi.at/wien statt bisher wien.öffi.at.',
        'Alte Links und Lesezeichen führen automatisch zur neuen Adresse. Eingebettete Anzeigen auf anderen Websites laufen unverändert weiter.',
        'Deine gemerkten Linien, Lieblingshaltestellen und Einstellungen ziehen beim ersten Besuch automatisch mit.',
        'Hast du öffi.at am Homescreen abgelegt, entferne das alte Symbol und lege die Seite neu ab.',
      ],
      en: [
        'The site for Vienna has a new address: öffi.at/wien instead of wien.öffi.at.',
        'Old links and bookmarks lead to the new address automatically. Displays embedded on other websites keep working unchanged.',
        'Your saved lines, favourite stops and settings move over automatically on your first visit.',
        'If you added öffi.at to your home screen, remove the old icon and add the site again.',
      ],
    },
    href: '/hilfe/homescreen',
  },
  {
    date: '2026-12-31',
    title: { de: 'Verbindungssuche', en: 'Journey planner' },
    changes: {
      de: [
        'Unter „Route“ findest du jetzt Verbindungen mit U-Bahn, Bim, Bus und S-Bahn. Start und Ziel können Haltestellen, Adressen oder dein Standort sein.',
        'Aktuelle Störungen stehen direkt bei der betroffenen Fahrt. Auf jeder Haltestellenseite startest du die Suche mit „von hier“ oder „hierher“.',
        'Die Verbindungen berechnen die Wiener Linien. Die Zeiten sind Fahrplanzeiten ohne Echtzeit. ÖBB-Regional- und Fernzüge wie REX oder Railjet sind nicht enthalten, S-Bahnen schon.',
        'Deinen Standort fragt die Seite nur ab, wenn du „Mein Standort“ antippst. Er wird auf etwa 10 Meter gerundet und nicht gespeichert.',
      ],
      en: [
        'Under “Route” you can now find journeys by metro, tram, bus and S-Bahn. Start and destination can be stops, addresses or your location.',
        'Current disruptions are shown right at the affected ride. On every stop page you can start a search with “from here” or “to here”.',
        'Journeys are calculated by Wiener Linien. Times are scheduled times without real-time data. ÖBB regional and long-distance trains such as REX or Railjet are not included; S-Bahn trains are.',
        'The site only asks for your location when you tap “My location”. It is rounded to about 10 metres and not stored.',
      ],
    },
    href: '/verbindung',
  },
  {
    date: '2026-12-31',
    title: { de: 'Züge in eingebetteten Abfahrtstafeln', en: 'Trains in embedded departure boards' },
    changes: {
      de: [
        'Die Stile „Bahnhof“ und „Flughafen“ zeigen an Haltestellen mit Bahnhof jetzt auch die nächsten Züge der ÖBB, mit Zugnummer und den nächsten Halten.',
        'Die Zeiten der Züge kommen aus dem Fahrplan der ÖBB und sind als solche gekennzeichnet.',
      ],
      en: [
        'The “Station” and “Airport” styles now also show the next ÖBB trains at stops with a railway station, with train number and the next stops.',
        'Train times come from the ÖBB timetable and are marked as such.',
      ],
    },
    href: '/widgets',
  },
  {
    date: '2026-12-31',
    title: { de: 'Züge im Abfahrtsmonitor', en: 'Trains in the departure board' },
    changes: {
      de: [
        'An Haltestellen mit Bahnhof stehen unter den Abfahrten der Wiener Linien jetzt auch die nächsten Züge der ÖBB, mit Zugnummer, Gleis und den nächsten Halten.',
        'Die Zeiten kommen aus dem Fahrplan der ÖBB und sind als solche gekennzeichnet. Verspätungen und Ausfälle sind darin nicht enthalten.',
      ],
      en: [
        'At stops with a railway station, the next ÖBB trains now appear below the Wiener Linien departures, with train number, track and the next stops.',
        'The times come from the ÖBB timetable and are marked as such. Delays and cancellations are not included.',
      ],
    },
    href: '/abfahrtsmonitor',
  },
  {
    date: '2026-12-31',
    title: { de: 'Fahrplanzeiten, wenn die Echtzeit fehlt', en: 'Timetable when real-time data is missing' },
    changes: {
      de: [
        'Sind die Live-Abfahrten der Wiener Linien nicht erreichbar, zeigt der Abfahrtsmonitor die geplanten Abfahrten laut Fahrplan, deutlich als solche gekennzeichnet.',
      ],
      en: [
        'When the Wiener Linien live departures are unavailable, the departure board shows the scheduled departures from the timetable, clearly marked as such.',
      ],
    },
    href: '/abfahrtsmonitor',
  },
  {
    date: '2026-12-31',
    title: { de: 'Mein öffi', en: 'My öffi' },
    changes: {
      de: [
        'Unter „Mein öffi“ stehen alle Einstellungen an einem Ort: gemerkte Linien und Lieblingshaltestellen, Sprache und Darstellung sowie der Haltestellen-Verlauf.',
        'Es gibt keine Anmeldung. Alles bleibt in deinem Browser und lässt sich dort mit einem Klick vollständig löschen.',
      ],
      en: [
        '“My öffi” brings all settings together in one place: saved lines and favourite stops, language and appearance, and your stop history.',
        'There is no sign-in. Everything stays in your browser and can be deleted there completely with one click.',
      ],
    },
    href: '/einstellungen',
  },
  {
    date: '2026-12-31',
    title: { de: 'Einstellungen per Link übertragen', en: 'Transfer settings with a link' },
    changes: {
      de: [
        'Deine Einstellungen lassen sich jetzt auch als Link auf ein anderes Gerät bringen. Die Sicherung enthält zusätzlich Sprache und Darstellung; Datei und Code auf Wunsch auch den Verlauf.',
        'Vor dem Übernehmen zeigt die Seite, was die Sicherung enthält, und du wählst zwischen Zusammenführen und Ersetzen.',
        'Die Seite zeigt, wann du zuletzt gesichert hast, und kann deinen Browser bitten, die Daten dauerhaft zu behalten.',
      ],
      en: [
        'You can now also move your settings to another device with a link. The backup now includes language and appearance; file and code can also include your stop history.',
        'Before anything is applied, the page shows what the backup contains, and you choose between merging and replacing.',
        'The page shows when you last made a backup and can ask the browser to keep the data permanently.',
      ],
    },
    href: '/einstellungen',
  },
  {
    date: '2026-12-31',
    title: { de: 'Zwei neue Stile für eingebettete Abfahrten', en: 'Two new styles for embedded departures' },
    changes: {
      de: [
        'Abfahrten lassen sich jetzt auch als Abfahrtstafel wie am Bahnhof einbetten: blaue Tafel, jede Abfahrt mit Uhrzeit und Steig, Hinweise im gelben Balken.',
        'Der zweite neue Stil erinnert an die Fallblattanzeigen, die früher an Flughäfen hingen: Die Zeichen klappen beim Wechsel um.',
        'Beide zeigen die tatsächliche Abfahrtszeit. Liegt für eine Fahrt keine Echtzeit vor, ist die Zeit laut Fahrplan gekennzeichnet.',
      ],
      en: [
        'Departures can now also be embedded as a departure board like at a railway station: blue board, every departure with its time and platform, notices in a yellow bar.',
        'The second new style recalls the split-flap boards airports used to have: characters flip when they change.',
        'Both show the actual departure time. Where there is no real-time data for a trip, the time is marked as scheduled.',
      ],
    },
    href: '/widgets',
  },
  {
    date: '2026-12-31',
    title: { de: 'Offener Quellcode', en: 'Open source' },
    changes: {
      de: [
        'Der Quellcode der Website und der Schnittstelle ist jetzt auf GitHub öffentlich. Du kannst nachlesen, wie öffi.at funktioniert, und ihn unter der Lizenz AGPL-3.0 selbst verwenden.',
        'Fehler und Vorschläge lassen sich dort direkt melden.',
      ],
      en: [
        'The source code of the website and its API is now public on GitHub. You can see how öffi.at works and use the code yourself under the AGPL-3.0 licence.',
        'You can also report bugs and suggestions there.',
      ],
    },
    href: '/lizenzen',
  },
  {
    date: '2026-12-31',
    title: { de: 'Linienfarben wie im Fahrplan', en: 'Line colours as in the timetable' },
    changes: {
      de: ['U-Bahn, Straßenbahn und Bus tragen jetzt die Farben aus den Fahrplandaten der Wiener Linien. Das gilt auf allen Seiten, in der Karte und in eingebetteten Anzeigen.'],
      en: ['Metro, tram and bus lines now use the colours from the Wiener Linien timetable data. This applies to all pages, the map and embedded displays.'],
    },
    href: '/linien',
  },
  {
    date: '2026-12-31',
    title: { de: 'Linienfilter besser lesbar', en: 'Line filter easier to read' },
    changes: {
      de: ['Abgewählte Linien im Filter und im Archiv sind jetzt grau mit Rand statt halb durchsichtig und haben mehr Kontrast.'],
      en: ['Deselected lines in the filter and the archive are now grey with a border instead of semi-transparent, and have more contrast.'],
    },
  },
  {
    date: '2026-12-11',
    title: { de: 'Startseite ohne Wartezeit', en: 'Home page without waiting' },
    changes: {
      de: [
        'Die aktuellen Meldungen sind beim Öffnen der Startseite sofort da, statt erst nach dem Laden im Browser.',
        'Danach prüft die Seite nur noch, ob sich etwas geändert hat, und lädt neue Daten nur dann.',
      ],
      en: [
        'Current reports appear as soon as the home page opens, instead of after loading in the browser.',
        'After that, the page only checks whether anything has changed and loads new data only when it has.',
      ],
    },
    href: '/',
  },
  {
    date: '2026-12-11',
    title: { de: 'Ein Ereignis, ein Eintrag', en: 'One event, one entry' },
    changes: {
      de: [
        'Geben die Wiener Linien zu einem Ereignis mehrere Meldungen aus, etwa eine gemeinsame und eine je Linie, stehen sie jetzt als ein Eintrag mit allen betroffenen Linien in der Liste.',
        'Die Detailseite zeigt alle diese Meldungen mit ihrem vollen Text auf einer Seite. Die Statistik zählt ein solches Ereignis einmal.',
      ],
      en: [
        'When Wiener Linien issue several reports for one event, such as a joint one and one per line, they now appear as a single entry listing all affected lines.',
        'The detail page shows all of these reports with their full text on one page. The statistics count such an event once.',
      ],
    },
  },
  {
    date: '2026-12-11',
    title: { de: 'Meine Linien', en: 'My lines' },
    changes: {
      de: [
        'Mit dem Stern auf einer Linienseite merkst du dir die Linie. Deine Linien stehen mit ihren Meldungen oben auf der Startseite.',
        'Die Auswahl bleibt in deinem Browser und wird nicht übertragen.',
      ],
      en: [
        'Use the star on a line page to save the line. Your lines appear with their reports at the top of the home page.',
        'Your selection stays in your browser and is not sent anywhere.',
      ],
    },
    href: '/linien',
  },
  {
    date: '2026-12-11',
    title: { de: 'Einstellungen auf ein anderes Gerät übertragen', en: 'Move settings to another device' },
    changes: {
      de: [
        'Unter „Einstellungen“ lassen sich gemerkte Linien und Haltestellen als Datei oder kurzer Code sichern und auf einem anderen Gerät wieder einlesen.',
        'Das empfiehlt sich auch, weil manche Browser lokale Daten nach einiger Zeit löschen.',
      ],
      en: [
        'Under “Settings” you can save your lines and stops as a file or a short code and import them on another device.',
        'This is also worth doing because some browsers delete local data after a while.',
      ],
    },
    href: '/einstellungen',
  },
  {
    date: '2026-12-11',
    title: { de: 'Seiten je Betreiber', en: 'Pages per operator' },
    changes: {
      de: ['Für die Wiener Linien und die ÖBB gibt es jetzt eigene Seiten mit den aktuellen Meldungen, allen Linien und einer Statistik der letzten 30 Tage.'],
      en: ['Wiener Linien and ÖBB now have their own pages with current reports, all lines and statistics for the last 30 days.'],
    },
    href: '/betreiber',
  },
  {
    date: '2026-12-11',
    title: { de: 'Aktionen in einer Zeile', en: 'Campaigns on one line' },
    changes: {
      de: [
        'Aktionen der Wiener Linien, die an vielen Haltestellen gleichzeitig angezeigt werden, stehen auf der Startseite jetzt in einer eigenen Zeile statt zwischen den Meldungen.',
        'Sie zählen nicht als Störung in der Statistik.',
      ],
      en: [
        'Wiener Linien campaigns shown at many stops at once now appear on their own line on the home page instead of among the reports.',
        'They do not count as disruptions in the statistics.',
      ],
    },
  },
  {
    date: '2026-12-11',
    title: { de: 'Besser lesbar', en: 'Easier to read' },
    changes: {
      de: ['Rote und grüne Schrift hat jetzt mehr Kontrast, Links im Text sind unterstrichen.'],
      en: ['Red and green text now has more contrast, and links in running text are underlined.'],
    },
  },
  {
    date: '2026-12-04',
    title: { de: 'Wartungen angekündigt', en: 'Maintenance announcements' },
    changes: {
      de: [
        'Geplante Wartungsarbeiten an öffi.at werden bei Bedarf oben auf jeder Seite angekündigt, mit Zeitraum und Link auf die Statusseite.',
        'Die Statusseite liegt jetzt unter status.öffi.at und bleibt erreichbar, auch wenn öffi.at selbst gewartet wird.',
      ],
      en: [
        'Planned maintenance of öffi.at is announced at the top of every page when needed, with the time window and a link to the status page.',
        'The status page now lives at status.öffi.at and stays reachable even while öffi.at itself is under maintenance.',
      ],
    },
  },
  {
    date: '2026-12-04',
    title: { de: 'Klimatisierte Fahrzeuge einheitlich markiert', en: 'Air-conditioned vehicles marked consistently' },
    changes: {
      de: ['Die Schneeflocke steht im Abfahrtsmonitor jetzt immer bei der nächsten Abfahrt, wenn genau dieses Fahrzeug klimatisiert ist.'],
      en: ['The snowflake in the departure monitor now always sits next to the next departure if that particular vehicle is air-conditioned.'],
    },
  },
  {
    date: '2026-11-26',
    title: { de: 'Badner Bahn in Echtzeit', en: 'Badner Bahn in real time' },
    changes: {
      de: [
        'Der Abfahrtsmonitor zeigt jetzt auch die Badner Bahn: Echtzeit-Abfahrten an allen Haltestellen von der Oper bis Baden.',
        'Als Überlandstraßenbahn ist sie in den Filtern unter „Bim“ zu finden und in ihrer eigenen Linienfarbe dargestellt.',
      ],
      en: [
        'The departure monitor now includes the Badner Bahn: real-time departures at all stops from the Oper to Baden.',
        'As an interurban tram, it is listed under “Tram” in the filters and shown in its own line colour.',
      ],
    },
    href: '/linie/wlb',
  },
  {
    date: '2026-11-26',
    title: { de: 'Gesperrte Bahnsteige im Abfahrtsmonitor', en: 'Closed platforms in the departure monitor' },
    changes: {
      de: [
        'Ist ein Bahnsteig gesperrt, weist der Abfahrtsmonitor direkt beim betroffenen Bahnsteig darauf hin und verlinkt die Meldung.',
        'Die Abfahrten der übrigen Bahnsteige bleiben dabei vollständig sichtbar.',
      ],
      en: [
        'If a platform is closed, the departure monitor points this out at the platform itself and links to the report.',
        'Departures from the other platforms remain fully visible.',
      ],
    },
  },
  {
    date: '2026-11-26',
    title: { de: 'Hinweise an vielen Haltestellen', en: 'Notices at many stops' },
    changes: {
      de: ['Hinweise, die die Wiener Linien an vielen Haltestellen gleichzeitig ausgeben, sind jetzt zu einem Eintrag zusammengefasst.'],
      en: ['Notices that Wiener Linien issue at many stops at the same time are now combined into a single entry.'],
    },
  },
  {
    date: '2026-11-26',
    title: { de: 'Treffsicherere Suche', en: 'More accurate search' },
    changes: {
      de: [
        'Haltestellen außerhalb Wiens sind auch über ihren Ort zu finden.',
        'Die Badner Bahn ist auch unter ihrem Namen zu finden, nicht nur unter ihrem Linienkürzel.',
        'Umlaute, Groß- und Kleinschreibung sowie Leer- und Satzzeichen spielen keine Rolle mehr: „schoenbrunn“ findet Schönbrunn, „u 6“ die U6.',
        'Linien mit einstelligem Namen wie D oder 2 erscheinen schon nach dem ersten Zeichen.',
      ],
      en: [
        'Stops outside Vienna can also be found by their town.',
        'The Badner Bahn can be found by its name, not only by its line code.',
        'Umlauts, upper and lower case, spaces and punctuation no longer matter: “schoenbrunn” finds Schönbrunn, “u 6” finds the U6.',
        'Lines with a single-character name such as D or 2 appear after the first character.',
      ],
    },
  },
  {
    date: '2026-11-21',
    title: { de: 'Störungen genauer eingeordnet', en: 'Disruptions sorted more precisely' },
    changes: {
      de: [
        'Mehrere Meldungen zum selben Vorfall erscheinen als eine Störung mit durchgehendem Verlauf.',
        'Kurzfristige Hinweise an Haltestellen, etwa nach einem Unfall, stehen jetzt unter „Akut“, auch wenn es dazu keine eigene Störungsmeldung gibt.',
        'Der Filter nach Meldungsart zeigt wieder alle Hinweise.',
      ],
      en: [
        'Several reports about the same incident appear as one disruption with a continuous history.',
        'Short-term notices at stops, for example after an accident, now appear under “Acute”, even if there is no separate disruption report.',
        'The filter by type of report shows all notices again.',
      ],
    },
  },
  {
    date: '2026-11-20',
    title: { de: 'Störungen neu gestaltet', en: 'Disruptions redesigned' },
    changes: {
      de: [
        'Die Startseite zeigt oben, wann zuletzt aktualisiert wurde, und hebt akute Störungen in einer eigenen Fläche hervor. Wie viele davon U-Bahn, Bim, Bus und Bahn betreffen, steht gleich darüber.',
        'Hinweise an Haltestellen stehen als eine Zeile je Haltestelle mit den betroffenen Linien. Ein Klick drauf öffnet die Störungen dieser Haltestelle.',
        'Auf der Seite einer Störung steht der Verlauf als Zeitleiste, neueste Änderung zuerst. Frühere und zugehörige Meldungen sind darunter aufklappbar, Wiederholungen werden zusammengefasst.',
        'Haltestellen haben zwei Bereiche, Abfahrten und Störungen: am Handy als Tabs, am Computer nebeneinander. Jede Meldung bekommt eine eigene Karte.',
        'Linienseiten zeigen oben die Strecke und akute Störungen, weitere Meldungen sind nach Art aufklappbar.',
        'Die Navigation am Handy schwebt jetzt über dem Inhalt und lässt sich seitlich wischen.',
      ],
      en: [
        'The start page shows when it was last updated and highlights acute disruptions in a separate area. How many affect the U-Bahn, trams, buses and trains is shown right above.',
        'Notices at stops are shown as one row per stop with the lines concerned. Clicking it opens the disruptions of that stop.',
        'On a disruption page, the history is shown as a timeline, newest change first. Earlier and related reports can be expanded below, and repeats are combined.',
        'Stops have two sections, departures and disruptions: as tabs on a phone, side by side on a computer. Each report gets its own card.',
        'Line pages show the route and acute disruptions at the top, further reports can be expanded by type.',
        'The navigation on phones now floats above the content and can be swiped sideways.',
      ],
    },
    href: '/',
  },
  {
    date: '2026-11-20',
    title: { de: 'Aufzüge, Homescreen und Feinschliff', en: 'Elevators, home screen and polish' },
    changes: {
      de: [
        'Aufzugsmeldungen zeigen, ob ein Aufzug gewartet wird oder außer Betrieb ist. „Betrifft mich noch“ gibt es nur noch dort, wo es sinnvoll ist.',
        'öffi.at lässt sich am Handy wie eine App auf den Homescreen legen. Ein dezenter Hinweis erklärt, wie das geht, und eine neue Hilfeseite beschreibt es für iPhone und Android.',
        'Die Hilfe zu Google erklärt, wie man öffi.at als bevorzugte Quelle auswählt.',
        'Meldungen, die mehrere Linien untereinander aufzählen, behalten ihre Zeilenumbrüche.',
        'Hat eine Meldung noch kein bekanntes Ende, steht dort „Dauer unbekannt“ statt eines falschen Zeitraums.',
        'Täglich neu ausgegebene, gleichlautende Hinweise bleiben eine Meldung, statt jeden Tag eine neue anzulegen.',
        'Haltestellennamen werden in der englischen Übersetzung nicht mehr mitübersetzt.',
        'Bessere Lesbarkeit: mehr Kontrast bei den Zählern in den Filtern, unterstrichene Links in der Fußzeile, und die Seite springt beim Laden nicht mehr.',
        'Die Störungsliste lädt deutlich schneller.',
      ],
      en: [
        'Elevator reports show whether an elevator is being serviced or out of order. “Still affecting me” is now only offered where it makes sense.',
        'On a phone, öffi.at can be added to the home screen like an app. A subtle hint explains how, and a new help page describes it for iPhone and Android.',
        'The help on Google explains how to choose öffi.at as a preferred source.',
        'Reports that list several lines one below the other keep their line breaks.',
        'If a report has no known end yet, it says “Duration unknown” instead of a wrong time span.',
        'Identical notices that are issued again every day remain one report instead of a new one each day.',
        'Stop names are no longer translated in the English translation.',
        'Easier to read: more contrast for the counts in the filters, underlined links in the footer, and the page no longer jumps while loading.',
        'The list of disruptions loads much faster.',
      ],
    },
    href: '/hilfe/homescreen',
  },
  {
    date: '2026-11-16',
    title: { de: 'Störungen auf einen Blick', en: 'Disruptions at a glance' },
    changes: {
      de: [
        'Unter „Akut“ stehen jetzt nur noch die eigentlichen Störungen.',
        'Kurze Hinweise der Wiener Linien zu einzelnen Haltestellen, etwa „Ersatzbus hält gegenüber“, haben einen eigenen Bereich. Was zur selben Störung oder Baustelle gehört, steht beisammen, und man sieht, worum es geht.',
        'Kommt eine Störung mehrfach herein, zum Beispiel einmal pro Linie, steht sie nur noch einmal in der Liste.',
        'Ein Suchfeld oben findet Linien, Haltestellen und Störungen.',
        'Die Filter sind aufgeräumt, und am Handy ist alles leichter zu lesen.',
      ],
      en: [
        '“Acute” now shows only actual disruptions.',
        'Short notices from Wiener Linien about individual stops, such as “Replacement bus stops opposite”, have their own section. Everything that belongs to the same disruption or construction work is shown together, so you can see what it is about.',
        'If a disruption is reported several times, for example once per line, it now appears only once in the list.',
        'One search field at the top finds lines, stops and disruptions.',
        'The filters are tidier, and everything is easier to read on a phone.',
      ],
    },
  },
  {
    date: '2026-11-07',
    title: { de: 'Performance: ruhigere Anzeiger', en: 'Performance: calmer displays' },
    changes: {
      de: ['Eingebettete Anzeiger rufen ihre Daten nicht mehr alle im selben Moment ab; das entlastet die Schnittstelle, auch wenn viele Anzeiger gleichzeitig laufen.', 'Störungshinweise in den Abfahrtsanzeigern werden nur noch etwa jede Minute geladen statt bei jedem Abruf der Abfahrten.', 'Ist die Schnittstelle kurz ausgelastet, bleiben die zuletzt geladenen Daten stehen, statt eine Fehlermeldung zu zeigen; der nächste Abruf folgt etwas später.'],
      en: ['Embedded displays no longer fetch their data all at the same moment; this takes load off the interface, even when many displays run at once.', 'Disruption notices in the departure displays are now loaded about once a minute instead of with every departure update.', 'If the interface is briefly busy, the last loaded data stays on screen instead of showing an error; the next update follows a little later.'],
    },
    href: '/widgets',
  },
  {
    date: '2026-11-06',
    title: { de: 'Störungsstatistik', en: 'Disruption statistics' },
    changes: {
      de: ['Die neue Seite Statistik zeigt, wie viele Meldungen es gab – insgesamt, nach Art und im Verlauf über bis zu drei Jahre.', 'Filter nach Linien, Haltestelle und Art der Meldung; die Auswahl steckt in der Adresse und lässt sich teilen.', 'Eine Liste zeigt die Linien mit den meisten Meldungen im gewählten Zeitraum.'],
      en: ['The new statistics page shows how many reports there were – in total, by type and over time for up to three years.', 'Filter by lines, stop and type of report; the selection is part of the address and can be shared.', 'A list shows the lines with the most reports in the selected period.'],
    },
    href: '/statistik',
  },
  {
    date: '2026-11-06',
    title: { de: 'Mehr Anzeiger zum Einbetten', en: 'More displays to embed' },
    changes: {
      de: ['Neue Stile: die alten U-Bahn-Anzeiger mit LCD-Segmenten, drei Generationen von Bim-Anzeigern und ein Stil für E-Paper-Displays.', 'Die Seite Widgets stellt alle Stile vor und bietet Vorlagen, etwa für eine Vereinswebsite oder ein Infodisplay.', 'Klimatisierte Fahrzeuge sind im Abfahrtsmonitor und in den Anzeigern mit einer Schneeflocke markiert.'],
      en: ['New styles: the old U-Bahn displays with LCD segments, three generations of tram-stop displays and a style for e-paper displays.', 'The widgets page presents all styles and offers templates, for example for a club website or an information display.', 'Air-conditioned vehicles are marked with a snowflake in the departure monitor and in the displays.'],
    },
    href: '/widgets',
  },
  {
    date: '2026-11-06',
    title: { de: 'Neue Hilfe und Vorschaubilder', en: 'New help and preview images' },
    changes: {
      de: ['Die Hilfe ist neu aufgebaut: eine Übersicht mit Suche und eine eigene Seite je Thema, etwa woher die Daten kommen oder wie man Abfahrten liest; dazu häufige Fragen und ein Glossar.', 'Geteilte Links zu Störungen und Haltestellen zeigen ein Vorschaubild mit den wichtigsten Angaben.', 'Die Seite Lizenzen & Nutzung nennt Datenquellen, Schriften und die Bedingungen für eingebettete Anzeigen.'],
      en: ['The help has been rebuilt: an overview with search and a page per topic, such as where the data comes from or how to read departures; plus frequently asked questions and a glossary.', 'Shared links to disruptions and stops show a preview image with the key details.', 'The licences & terms page lists data sources, fonts and the terms for embedded displays.'],
    },
    href: '/hilfe',
  },
  {
    date: '2026-10-16',
    title: { de: 'Abfahrten und Störungen zum Einbetten', en: 'Departures and disruptions to embed' },
    changes: {
      de: ['Live-Abfahrten einer Haltestelle oder aktuelle Störungen lassen sich als Anzeige auf der eigenen Website zeigen.', 'Abfahrten gibt es im öffi-Look, als modernen Bahnsteig-Bildschirm und im Stil der klassischen Wiener Anzeiger von Bim-Haltestelle und U-Bahn; Störungen im öffi-Look und als modernen Bildschirm – jeweils hell oder dunkel.', 'Die Anzeige passt sich der Breite der Seite an, die Höhe wächst automatisch mit.'],
      en: ['Show live departures for a stop or current disruptions as a display on your own website.', 'Departures come in the öffi look, as a modern platform screen and in the style of the classic Vienna tram-stop and U-Bahn displays; disruptions in the öffi look and as a modern screen – light or dark.', 'The display fits the width of the page and its height adapts automatically.'],
    },
    href: '/einbetten',
  },
  {
    date: '2026-09-27',
    title: { de: 'Übersichtlichere Linienansichten und neue Hilfe', en: 'Clearer line views and new help pages' },
    changes: {
      de: ['Streckenverläufe lassen sich einzeln auswählen; Karte und Haltestellenplan zeigen dieselbe Variante.', 'Symbole machen Meldungsarten wie Aufzugsstörungen leichter erkennbar.', 'Die neue Hilfe erklärt Verkehrsdaten und Funktionen und erleichtert das Melden von Problemen.', 'Aktuelle Störungen lassen sich als RSS- oder Atom-Feed abonnieren.'],
      en: ['Choose one route at a time; the map and stop diagram show the same variant.', 'Icons make notice types such as elevator disruptions easier to recognise.', 'New help pages explain transport data and features and make reporting problems easier.', 'Subscribe to current disruptions as an RSS or Atom feed.'],
    },
    href: '/hilfe/streckenvarianten',
  },
]
