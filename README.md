# Klavier-Trainer

Private Übe-App im Browser für Noten, Tonleitern, Akkorde und Intervalle am E-Piano (Web MIDI).
Der Funktionsumfang steht in [Klavier-Trainer – Funktionsumfang.md](Klavier-Trainer%20–%20Funktionsumfang.md).

## Voraussetzungen

- Node.js 20 oder neuer (getestet mit Node 24) und npm
- Chrome oder Chromium, weil nur diese Browser Web MIDI unterstützen

## Lokal starten (Entwicklung)

```bash
npm install        # einmalig: Abhängigkeiten installieren
npm run dev        # Dev-Server starten
```

Dann im Browser http://localhost:8080 öffnen. Ein per USB angeschlossenes Piano wird automatisch erkannt.
Ohne Piano funktioniert die Bildschirm-Klaviatur als Ersatz.

Web MIDI funktioniert nur über `localhost` oder HTTPS. Über die WLAN-IP eines anderen Geräts klappt es nicht.

## Production-Build lokal ansehen

```bash
npm run build      # Typprüfung + Build nach dist/
npm run preview    # dist/ auf http://localhost:8080 ausliefern
```

Erst der Build enthält den Service Worker, also Offline-Betrieb und Installation als PWA.

## Tests

```bash
npm test           # Unit-Tests (Vitest)
npm run test:e2e   # Browser-Tests (Playwright, mit simuliertem MIDI-Piano)
npm run typecheck  # Typprüfung (vue-tsc)
```

Vor dem ersten `npm run test:e2e` muss einmalig der Test-Browser installiert werden: `npx playwright install chromium`.
Die E2E-Tests starten den Dev-Server selbst, oder sie nutzen einen, der schon läuft.

## Auf dem Tablet betreiben

1. `npm run build`
2. Den Ordner `dist` aufs Tablet kopieren, z. B. nach `Documents/klavier-trainer`.
3. Einen statischen Webserver (z. B. „Simple HTTP Server“) auf diesen Ordner richten: Port **8080**, möglichst nur `127.0.0.1`.
4. In Chrome `http://localhost:8080` öffnen und die App installieren („Zum Startbildschirm hinzufügen“).
5. Den Server danach stoppen. Die App läuft offline weiter.

**Immer denselben Port verwenden.** Die gespeicherten Daten hängen an Adresse und Port.
Für ein Update kopierst du den neuen `dist` darüber, startest den Server, öffnest die App, bestätigst „Jetzt aktualisieren“ und stoppst den Server wieder.
Weitere Details stehen in der Spezifikation im Abschnitt „Simple HTTP Server – Einrichtung“.

## Sonstiges

- `npm run icons` erzeugt die PWA-Icons neu aus `public/favicon.svg`.
- Backups (JSON-Export und -Import) findest du in der App unter „Einstellungen → Daten“.
