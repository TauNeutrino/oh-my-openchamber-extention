# oMoC Pack Manager (omoc-manager)

OpenChamber-Extension und **Distributionsfahrzeug** für das
**oh-my-openchamber**-Pack: Wer die Extension installiert, braucht nichts
weiter. Pro Projekt bietet das Panel bei fehlendem Pack „Pack aktivieren“
(Installation aus dem mitgebündelten Pack) und bei veraltetem Pack
„Pack aktualisieren“ an; nie wird etwas global installiert — alles landet
im jeweiligen Projekt unter `.opencode/`.

- **Agenten sind die kanonische, selbst verwaltete Quelle**: Modelle und
  Prompt-Inhalte werden ausschließlich über das Panel gepflegt
  (`POST /set-agent-model`, `POST /set-agent-body`).
- **Aktualisieren** überschreibt nur Pack-Ressourcen und frischt die
  Agent-Doctrine auf — Modelle, `chains.json` und `<!-- custom:begin -->`-Blöcke
  bleiben erhalten; der Panel zeigt veraltete Agenten („veraltet“) und das
  Versionsverhältnis (installiert → verfügbar) an. Beim Build wird das Pack
  gebündelt (offline-Pfad); zusätzlich prüft das Panel das neueste GitHub-Release
  von **TauNeutrino/oh-my-openchamber** (5-Min-Cache) und bietet
  „Aus GitHub aktualisieren" — manifest- und sha256-geprüft, erst danach wird
  etwas angewendet. Ohne Netz läuft alles über die gebündelte Version.
- `chains.json` ist Referenz-Dokumentation (kein Drift/Fehler).
- **Releases:** Pack-Releases entstehen in Repo 1 ([oh-my-openchamber](https://github.com/TauNeutrino/oh-my-openchamber), Tag `pack/vX.Y.Z`); die CI dieses Repos bündelt das neueste Release stündlich und taggt `ext/pack-vX.Y.Z`. Neuere Pack-Releases kann die Extension zusätzlich direkt ziehen (Runtime-Pull über `pack-manifest.json`). Details: [AGENTS.md](AGENTS.md) und [docs/RELEASE.md](docs/RELEASE.md).
- Zusätzlich liest es den Report des Routing-Harness
  (`evals/results/report.json`) aus dem Pack-Quellverzeichnis.

## Installation

- **Ordner-Install:** OpenChamber Settings → Extensions → dieses Verzeichnis
  (`/home/dev/coding/omoc-extension`) als Extensions-Ordner eintragen. Das
  oh-my-openchamber-Pack ist bereits mitgebündelt (`service/pack/`, siehe
  `docs/CONTRACT.md`) — pro Projekt über „Pack aktivieren“ installieren.
- **Git-URL-Install:** sobald ein Repository existiert, dessen URL in den
  Extension-Einstellungen angeben.

## Was die Extension ausführt / schreibt

Der Dienst bündelt das Pack beim Build (`PACK_REPO`, standardmäßig
`../openchamber-orchestration`; `npm run build` schlägt fehl, wenn das
Pack-Repo fehlt). Pro Projekt:

- `POST /activate`: Pack-Ressourcen nach `.opencode/oh-my-openchamber/`
  (`chains.json` nur wenn fehlend), Skill nach `.opencode/skills/`,
  Generationslauf (erzeugt nur fehlende Agenten), conductor.md nur bei
  Erstinstallation (Modell aus chains.json gepinnt).
- `POST /update-pack`: Pack-Ressourcen überschreiben (nie `chains.json`, nie
  Agent-Dateien), `generate-agents.mjs --refresh` (Frontmatter + Custom-Blöcke
  bleiben), conductor.md-Merge. Nur auf ausdrücklichen Nutzer-Klick.
- `POST /regenerate`: nur fehlende Agent-Dateien erzeugen.

Keine Zugriffe außerhalb der übergebenen `projectDir`-Pfade (plus lesend
`packDir` für den Harness-Report). Details: `docs/CONTRACT.md`.

## MVP-Einschränkungen

- Kein Update-/Pull-Knopf für das Pack.
- Keine hostseitigen Einstellungen (projectDir/packDir werden nur im Panel
  lokal gespeichert und pro Request übergeben).

## Entwicklung

```sh
npm run check   # TypeScript-Prüfung (tsc --noEmit)
npm run build   # baut panel/main.js (IIFE) und service/main.js (ESM)
```
