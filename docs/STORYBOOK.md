# Storybook

Storybook zeigt die Bausteine von öffi.at einzeln, mit Varianten und Regeln zur Verwendung. Es ist nur für die Entwicklung da und kommt nicht auf die Website.

```sh
pnpm storybook        # ansehen unter http://localhost:6006
pnpm test:storybook   # bauen und alle Beispiele prüfen
```

Oben in der Leiste schaltest du zwischen hell und dunkel um. Die Seite „Docs“ je Baustein erklärt, wozu er da ist und wie er nicht verwendet wird.

## Einen Baustein aufnehmen

1. Datei `src/stories/bausteine/<Name>.stories.svelte` anlegen, am einfachsten nach dem Vorbild von `Button.stories.svelte`.
2. In `docs.description.component` den Zweck beschreiben und unter „Nicht so“ die häufigste falsche Verwendung.
3. `pnpm test:storybook` ausführen. Der Test öffnet jedes Beispiel in hell und dunkel und sucht mit axe nach Verstößen gegen WCAG 2.2 AA. Bilder liegen danach unter `screenshots/storybook/`.

Ausnahmen von einer Regel stehen in der Story unter `parameters.a11y.options.rules`, mit Begründung im Kommentar.

In Stories keine neuen Tailwind-Klassen verwenden, sondern `<style>`: Tailwind liest auch diesen Ordner und nähme die Klassen ins CSS der Website auf.
