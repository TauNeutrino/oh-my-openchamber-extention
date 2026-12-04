# Release management

Beide Repos haben eigene Release-Prozesse, die aneinander hängen:
Repo 1 (`oh-my-openchamber`) released den **Pack-Inhalt** (Doctrine/Skill/Generator,
Tag `pack/vX.Y.Z`), Repo 2 (`oh-my-openchamber-extention`) bündelt das neueste
Repo-1-Release per CI und released die **Extension** selbst (Tag `ext/vX.Y.Z`).

## Wie Repo 2 das Repo-1-Release bekommt

- **CI-Sync (primär):** `.github/workflows/sync-pack.yml` läuft stündlich und per
  manuellem Dispatch. Es prüft `releases/latest` von Repo 1; wenn die gebündelte
  Pack-Version älter ist: Repo 1 am Release-Tag auschecken, `npm run build`
  (vendors das Pack nach `service/pack/`), Bundles committen + pushen und bei
  inhaltlicher Änderung `ext/vX.Y.Z` taggen (Extension-Release).
- **Runtime-Pull (Sekundärkanal):** Die Extension kann das Repo-1-Release auch direkt
  ziehen — `/state` checkt `releases/latest` auf GitHub; „Pack aktualisieren" holt die
  Dateien über das `pack-manifest.json`-Asset (SHA256-Liste) am Release-Tag.
  Die gebündelte Kopie bleibt Offline-Fallback.

## Regeln (bindend)

1. **Pack-Inhalte (Doctrine, Personas, Protokolle, Skill, Generator, chains-Doku)**
   werden NUR in Repo 1 geändert. Repo 2 enthält keine eigene Pack-Doctrine; die
   Bündelung in `service/pack/` ist ein Build-Artefakt und wird committed.
2. **Versionen:** Extension-Release-Tag ist `ext/vX.Y.Z`, unabhängig von der
   Pack-Version. Die Pack-Version lebt allein in Repo 1 (`pack.json`).
3. **Bundles werden immer committed** — OpenChamber baut nie selbst
   (`panel/main.js`, `service/main.js`, `service/pack/`).
4. **Kein manuelles Editieren von `service/pack/`** — nur `npm run build` schreibt es.
5. Update-Merge-Regeln gegenüber Projekten (nicht änderbar):
   `chains.json`: Struktur (Personas/Tiers/Overlays) kommt aus dem Pack — neue
   Einträge werden mit Pack-Default-Modellen ergänzt, entfernte fallen weg;
   Modellwerte bestehender Einträge und `conductor` bleiben unberührt. Obsolete
   Agentendateien (nicht mehr zur Struktur passend, nie `conductor.md`) werden
   beim `/update-pack` automatisch entfernt. Agent-Dateien behalten Frontmatter
   (Modell, Permissions) und `<!-- custom:begin -->`-Blöcke — Updates erneuern nur
   die Doctrine-Abschnitte (via `generate-agents.mjs --refresh`).
   Fresh-Install (`POST /fresh-install`) ist die destruktive Ausnahme: löscht
   Pack-Verzeichnis, pack-eigene Skills und alle Agentendateien inkl.
   `conductor.md` (Modelle/custom-Blöcke gehen verloren), setzt `chains.json`
   auf Pack-Defaults zurück und installiert aus dem gebündelten Pack neu.
   Deaktivieren (`POST /deactivate`) entfernt Pack-Verzeichnis, pack-eigene
   Skills und alle Agentendateien (inkl. `conductor.md`; custom-Blöcke gehen
   verloren), ohne neu zu installieren; eigene User-Skills unter
   `.opencode/skills/` bleiben erhalten. Die Modellauswahl im Panel nutzt die
   OpenCode-Modellliste (`opencode api get /api/model`, nur tool-fähige
   Chat-Modelle mit `capabilities.tools`);
   konfigurierte, aber nicht verfügbare Modelle werden sofort markiert
   (fail-soft neutral, wenn die Liste nicht abrufbar ist). Der Service überwacht
   sein eigenes Bundle (`service/main.js`) und startet sich bei einer
   On-Disk-Aktualisierung selbst neu (graceful handover; schlägt der Ersatz fehl,
   läuft der alte Code weiter).

Siehe auch: `AGENTS.md` in Repo 1 für die Pack-Release-Schritte
(pack.json-Bump → Tag `pack/vX.Y.Z` → CI erzeugt Release + Manifest).
