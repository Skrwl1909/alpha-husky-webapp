# Tactical Ops · Premium Experience V3

Cel nie jest nową warstwą dekoracji. Gracz ma rozpoznać **co zrobić dalej**, **jak wrócić do przerwanej próby** i **co rzeczywiście zdobył**, bez czytania instrukcji o implementacji serwera. Projektowano od 320 px. Copy w grze pozostaje po angielsku.

## Audyt BEFORE (baseline 74e90ce)

| Obszar | Obserwacja | Zmiana V3 |
| --- | --- | --- |
| Command | W mobilnym pierwszym ekranie na 320 px rząd zakładek, karta OP03 i ciężar informacji potrafią zepchnąć główną akcję pod krawędź. Nagrody/powtórki nakładają się z Operations. | Na początku tylko zapisane próby albo jedna najważniejsza rekomendacja. Pozostałe obszary jako osobne wejścia. |
| Campaign OP01–03 | OP03 i bloki ekwipunku/nagród wyprzedzały OP01/02. Etykiety QA, preview i techniczne statusy zaburzały czytanie fabuły. | Chronologiczna prezentacja kręgosłupa kampanii. Wyświetlaj stan fabularny niezależnie od nagród. Odtwarzanie filmów tylko w Legacy. |
| Powrót do próby | Próby Field Ops, prób fabularnych, Trials, Counterstrike i Last Howl mają różne miejsca i kontrolki; gracz nie powinien szukać aktywnego warunku po zakładkach. | Command czyta potwierdzone rekordy i prowadzi do istniejących ścieżek każdej rozpoznanej próby; nie tworzy prób w tle. |
| Briefing / deployment | Cel i CTA już mieszczą się w pierwszym ekranie w części scenariuszy; duplikacja parametrów i nagłówków obniżała czytelność. | Wspólna oprawa karty operacji, klarowny cel, Squad/Loadout/Intel jako boczne wybory, szczegóły złożone. Zachowano wejścia bezpośrednie, przygotowanie i zaczep fabularny. |
| Combat HUD | Obszar jednostek, intencje, cel i działania konkurują na małym ekranie. | Czytelniejsza kolejność: zadanie, aktywna jednostka, wybór akcji; dalsze szczegóły na życzenie. Komendy, timingi i geometria planszy pozostają bez zmian. |
| Dialogue HUD | Niewielkie podpisy, podobny ciężar akcji oraz tekstu. | Jeden wiersz naraz, odrębny ton Howlera i Pack Comms, postęp, dyskretne sterowanie. Ten sam tekst i te same autorytatywne wyzwalacze. |
| After Action / nagrody | Warstwa dowodu i stan kuźni mogły konkurować z następną akcją. | Wspólna karta wyniku, widoczna prawda o zapisie, wyłącznie potwierdzona wypłata i następny krok przed panelem Forge. Szczegóły nadal dostępne. |
| Mobilność | CSS platformy i hosta wymagają obu wcięć: fizycznego oraz obszaru treści Telegram. Physical WebView nie wynika z sukcesu Chromium. | Respektowanie istniejących zmiennych wcięć, nacisk na czytelne cele dotykowe, brak animacji wymuszonych przy systemowym reduced motion. |

### Architektura informacji

- **Command**: najpierw zapisane misje; jeżeli nie ma zaakceptowanej, rekomendacja. Stan nieodczytany nie jest traktowany jak brak prób. Skróty prowadzą do obszarów, nie powielają katalogu i nie robią mutacji.
- **Operations → Campaign**: OP01 Broken Signal → OP02 The Dead Relay → OP03 The Silent Route, odrębnie zlecenie Ghost Signal i opcjonalna ekonomia powtórek. Złożona karta **Campaign Rewards** liczy wyłącznie roszczenia z autorytatywnego statusu. Replay i Training są odrębne.
- **Operations → Field Ops**: misje rotacyjne, oryginalne warunki okna i trybu. Zaakceptowana próba może być widoczna mimo zmiany rotacji.
- **Operations → Challenges**: Counterstrike, Last Howl, Signal Trials i dodatkowe wyzwania. Zachowany skrót Last Howl.
- **Squad**: skład, specjalizacje i zdolności. **Legacy**: historia, wyróżnienia, Cinematic Archive; odtwarzanie nie zmienia zapisu.
- **Przepływ**: Briefing → przygotowanie → autorytatywny deployment/obecna próba → Combat → zapis wyniku → następny krok. Nie utożsamiamy prezentacji z prawdą o wygranej/odblokowaniu.

### Kontrakt komponentów

| Komponent | Dane wejściowe | Ochrona |
| --- | --- | --- |
| WarTableAccepted / model SavedAction | Aktualny Foundation, C1/C11 i Replay | Deduplikacja po ID zaakceptowanej próby. Istniejące handlery briefingu, wznowienia lub odczytu. Bez automatycznego porzucenia, bez zgadywania tokena. |
| Campaign Rewards / Replay | Istniejący plan nagród, claimable/claimed/locked, uprawnienie i binding | Złożenie UI nie zmienia praw; wybory, trwałe receipts i pending collection bez reimplementacji. |
| CinematicArchive | Stan odblokowania oraz oryginalny odtwarzacz | Brak spoilerów, brak przyznawania nagród. Jeden punkt montowania w Legacy; pierwsze odtworzenie fabularne pozostaje na miejscu. |
| OperationPlate + MissionPreparation + OperationRecord | Gotowy tytuł, obraz, aktualny panel i stan zapisu | Wspólna hierarchia bez dodawania stanu serwera. Akcje pozostają w miejscu rozstrzygającym uprawnienia i w tej samej maszynie stanów. |
| Combat HUD | Aktualna klatka, rozkazy i istniejące akcje | Brak zmian w workerach, warunkach akcji, animacji kontaktu i settlement. Szczegóły nie przesuwają pola ani podstawowego docka. |
| CampaignTransmission | Te same EN linie, rozmówca i ich kolejność | Anonimowość Pack Comms, focus i opcje Next/Skip/Replay/Mute; reduced motion. Nie przejmuje sterowania serwerem. |

### Assety

V3 nie wymaga nowych plików artystycznych. Wykorzystuje istniejące płyty War Table oraz Mission Insignia, ilustracje OP01–OP03, ramy briefingów/wyników, portrety i markery Comms, istniejące ikony akcji oraz chronione filmy/postery. Zmiana interfejsu nie może blokować efektem wczytywania artu następnej akcji. Opcjonalnie po fizycznym QA można zamówić ciaśniejsze kadry 2:1 dla najczęściej używanych briefingów (bez assetowego blokera); nie jest to część tej gałęzi.

## Granice

Bez zmian backendu, waluty, progresji, decyzji fabularnych, lore, mechanik, rozszerzania oddziału ani aktywacji produkcyjnej. Termin „kompletne” nie oznacza weryfikacji realnego Telegrama ani użytkowników produkcyjnych. Stary tryb Chapter bez prawdziwej walki ma osobną ścieżkę naprawy w RC2; V3 nie wytwarza walki ani nagrody, a kompatybilność należy oceniać w obu wariantach.
