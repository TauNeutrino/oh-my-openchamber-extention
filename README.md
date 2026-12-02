# oMoC Pack Manager (omoc-manager)

OpenChamber-Extension zur Verwaltung installierter **oh-my-openchamber**-Packs:
Das Panel zeigt pro Persona die Modell-Kette (`chains.json`) und die daraus
erzeugten Agent-Dateien (`.opencode/agents/*.md`) samt Model, erkennt Abweichungen
(**Model-Drift**, fehlende Agent-Dateien, verwaiste Agent-Dateien) und kann die
Agenten neu generieren. Zusätzlich liest es den Report des Routing-Harness
(`evals/results/report.json`) aus dem Pack-Quellverzeichnis.

## Installation

- **Ordner-Install:** OpenChamber Settings → Extensions → dieses Verzeichnis
  (`/home/dev/coding/omoc-extension`) als Extensions-Ordner eintragen.
- **Git-URL-Install:** sobald ein Repository existiert, dessen URL in den
  Extension-Einstellungen angeben.

## Was die Extension ausführt

Der Dienst startet `node <projekt>/.opencode/oh-my-openchamber/generate-agents.mjs <projekt>`
im Zielprojekt (Timeout 30 s) und schreibt dort die Persona-Agent-Dateien neu.
Keine Zugriffe außerhalb der übergebenen `projectDir`/`packDir`-Pfade.

## MVP-Einschränkungen

- Kein Update-/Pull-Knopf für das Pack.
- Keine hostseitigen Einstellungen (projectDir/packDir werden nur im Panel
  lokal gespeichert und pro Request übergeben).

## Entwicklung

```sh
npm run check   # TypeScript-Prüfung (tsc --noEmit)
npm run build   # baut panel/main.js (IIFE) und service/main.js (ESM)
```
