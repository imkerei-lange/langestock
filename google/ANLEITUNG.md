# Google Drive einrichten

Einmal am PC, etwa 10 Minuten. Es kostet nichts. Danach gleicht die App von selbst ab.
Die Beschriftungen bei Google können leicht abweichen.

## 1. Skript anlegen
1. Öffne https://script.google.com und melde dich mit dem Google-Konto an, in dem die Daten liegen sollen.
2. Klicke auf **Neues Projekt** und nenne es oben links `LangeStock`.
3. Lösche den Inhalt von `Code.gs` und füge den Inhalt von `google/Code.gs` ein.
4. Links auf das Zahnrad (**Projekteinstellungen**) und **Manifestdatei „appsscript.json“ im Editor anzeigen** ankreuzen.
5. Zurück im Editor `appsscript.json` öffnen und den Inhalt durch den von `google/appsscript.json` ersetzen.
6. Speichern (Strg+S).

## 2. Einrichten
1. Öffne `Code.gs`, wähle oben die Funktion **einrichten** und klicke auf **Ausführen**.
2. Google fragt nach der Berechtigung. Das Skript darf nur Dateien sehen und ändern, die es selbst angelegt hat.
   Erscheint „Google hat diese App nicht überprüft“: Es ist dein eigenes Skript. Weiter über **Erweitert**.
3. Unten im Protokoll steht **Dein Schlüssel**. Kopiere ihn.
4. In deinem Google Drive gibt es jetzt den Ordner **LangeStock**.

## 3. Bereitstellen
1. Oben rechts **Bereitstellen**, dann **Neue Bereitstellung**.
2. Beim Zahnrad den Typ **Web-App** wählen.
3. **Ausführen als:** Ich. **Zugriff:** Jeder.
   „Jeder“ ist nötig, damit die App ohne Google-Anmeldung funktioniert. Ohne den Schlüssel gibt das Skript nichts heraus.
4. **Bereitstellen** und die **Web-App-URL** kopieren. Sie endet auf `/exec`.

## 4. App verbinden
1. In LangeStock unter „Automatisch in deinem Google Drive sichern?“ auf **Verbinden**.
2. Adresse und Schlüssel einfügen, **Verbinden**.
3. Für das nächste Gerät dort **Öffnen**, dann **Verbindungscode kopieren** und auf dem neuen Gerät einfügen.

Der Verbindungscode ist wie ein Passwort. Schick ihn nur dir selbst und lösche die Nachricht danach.

## Wenn etwas nicht stimmt
- **Schlüssel verloren oder in falschen Händen:** Funktion `neuerSchluessel` ausführen und alle Geräte neu verbinden.
- **Neue Fassung von `Code.gs`:** Einfügen, speichern, dann **Bereitstellen**, **Bereitstellungen verwalten**, Stift, Version **Neue Version**. So bleibt die Adresse gleich.
- **Dateien im Ordner LangeStock nicht von Hand ändern.** Wird der Ordner gelöscht, füllen die verbundenen Geräte ihn wieder auf.
