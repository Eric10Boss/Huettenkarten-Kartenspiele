# Hüttenkarten

Dreizehn Kartenspiele für die Runde am Tisch, komplett im Browser. Einer macht einen Tisch auf, die anderen scannen den QR-Code und spielen mit. Keine App, kein Konto.

**Spiele:** Lügen, Doppelkopf (mit gut 50 einstellbaren Sonderregeln), Mau-Mau, Arschloch, Schwimmen, Busfahrer, Durak, Poker, Stiche ansagen, Herzeln, 17 und 4, Schwarzer Peter, Quartett. Die Regeln stehen in der App. Fehlt jemand, spielen Computergegner mit.

## Wie es funktioniert

- Reine statische Seite ohne Build-Schritt, läuft auf GitHub Pages.
- Das Handy des Gastgebers führt das Spiel (`js/room.js`) und schickt jedem nur seine eigenen Karten. Die Seite muss dort offen bleiben. Nach einem Neuladen geht es an derselben Stelle weiter.
- Nachrichten laufen über zwei öffentliche MQTT-Vermittler gleichzeitig (`js/net.js`), verschlüsselt mit AES-GCM. Der Schlüssel steckt nur im QR-Code, hinter dem `#` im Link. Wer am Tisch sitzt, hat ihn: Gegen technisch versierte Schummler in der eigenen Runde schützt das nicht.
- Jedes Spiel ist eine Datei in `js/games/` mit Regeln, Zügen, Ansicht und Computergegner.

## Ohne Internet

Nach dem ersten Besuch liegt die ganze Seite im Speicher des Handys (`sw.js`). Ohne Netz geht: gegen Computergegner spielen und zu mehreren an einem Handy, das herumgegeben wird. Mehrere Handys brauchen weiterhin Internet.

Nach jeder Änderung `npm run build` ausführen. Das schreibt die Prüfsummen in `sw.js`, sonst bekommen die Handys die neue Version nicht. Ein Test wacht darüber.

## Entwickeln

```sh
python3 -m http.server 8000   # http://localhost:8000
npm test                      # simuliert für jedes Spiel und jede Spielerzahl viele Partien
```

Enthaltene Bibliotheken: [MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), Schrift [Barlow](https://github.com/jpt/barlow) (OFL).
