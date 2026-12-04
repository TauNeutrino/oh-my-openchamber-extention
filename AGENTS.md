# Repo 2: oh-my-openchamber-extention (OpenChamber-Extension)

Dieses Repo enthält den Verteil- und Verwaltungsapparat für das oh-my-openchamber-Pack:
OpenChamber-Extension (Panel + Host-Service). **Keine eigene Pack-Doctrine** — die Inhalte
(Doctrine, Personas, Protokolle, Skill, Generator) leben in Repo 1
**TauNeutrino/oh-my-openchamber** und werden hier nur gebündelt (`service/pack/`).

## Architektur-Kontext

- **Repo 1:** Pack-Quelle der Wahrheit. Änderungen am Routing-Verhalten passieren dort.
- **Dieses Repo (2):** Extension-UI und Service: Pack pro Projekt aktivieren, Agents & Modelle verwalten (Modelle/Prompts nur hier — User-only), Harness-Report.
- Bündelung: `build.mjs` kopiert Repo 1 (env `PACK_REPO`) nach `service/pack/`; gebaute Artefakte (`panel/main.js`, `service/main.js`, `service/pack/`) werden **immer committed** — OpenChamber baut nie selbst.

## Release-Prozess (bindend) — Details in [docs/RELEASE.md](docs/RELEASE.md)

1. **Pack-Updates kommen per CI:** `.github/workflows/sync-pack.yml` läuft stündlich + manuell. Neues Repo-1-Release (`pack/vX.Y.Z`) erkannt → Repo 1 am Tag auschecken → `npm run build` → Bundles committen → GitHub-Release `ext/pack-vX.Y.Z` anlegen. **Niemals `service/pack/` von Hand editieren.**
2. **Extension-eigene Releases** (Panel-/Service-Code): normale Commits auf `master`; die CI taggt Pack-Syncs automatisch. Eigene Extension-Releases manuell als `ext/vX.Y.Z`-Tag, wenn sich der Extension-Code ändert — Install in OpenChamber per Git-URL (`#ref` für einen festen Stand).
3. **Runtime-Pull:** die Extension checkt `releases/latest` von Repo 1 und kann Pack-Releases direkt am Tag ziehen (über `pack-manifest.json`); die gebündelte Kopie ist der Offline-Fallback.
4. Update-Merge-Regeln sind unveränderlich: `chains.json`: Struktur
   (Personas/Tiers/Overlays) kommt aus dem Pack — neue Einträge werden mit
   Pack-Default-Modellen ergänzt, entfernte fallen weg; Modellwerte bestehender
   Einträge und `conductor` bleiben unberührt. Obsolete Agentendateien (nicht
   mehr zur Struktur passend, nie conductor.md) werden beim `/update-pack`
   automatisch entfernt. Agent-Dateien behalten Frontmatter (Modell,
   Permissions) und `<!-- custom:begin -->`-Blöcke — Updates erneuern nur
   Doctrine-Abschnitte. Für einen kompletten Neuanfang löscht die destruktive
   Fresh-Install-Option (`POST /fresh-install`) das Pack-Verzeichnis, die
   pack-eigenen Skills und alle Agentendateien inkl. `conductor.md`
   (Modelle/custom-Blöcke gehen verloren), setzt `chains.json` auf die
   Pack-Defaults zurück und installiert anschließend aus dem gebündelten Pack neu.
   Deaktivieren (`POST /deactivate`) entfernt Pack-Verzeichnis, pack-eigene
   Skills und alle Agentendateien (inkl. `conductor.md`; Modelle/custom-Blöcke
   gehen verloren), ohne neu zu installieren; eigene User-Skills unter
   `.opencode/skills/` bleiben erhalten. Die Modellauswahl im Panel nutzt die
   OpenCode-Modellliste (`opencode api get /api/model`, nur tool-fähige
   Chat-Modelle mit `capabilities.tools`);
   konfigurierte, aber nicht verfügbare Modelle werden sofort markiert
   (fail-soft neutral, wenn die Liste nicht abrufbar ist). Der Service überwacht
   sein eigenes Bundle (`service/main.js`) und startet sich bei einer
   On-Disk-Aktualisierung selbst neu (graceful handover; schlägt der Ersatz fehl,
   läuft der alte Code weiter).
