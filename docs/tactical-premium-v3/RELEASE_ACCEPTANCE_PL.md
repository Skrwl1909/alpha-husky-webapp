# Tactical Ops Premium Experience V3 · akceptacja
Wydanie tylko frontendowe. Bazowy main: `74e90ce761be6530abadb7a98ee201390a446911`. Backend odniesienia dla zapisów Phase 2: `05b1ac5cf7c526d5cef4de0671e1ce20ace8b4e1`. Nie instaluj nowego backendu, nie zmieniaj flag. Eksperymentalny renderer nie należy do tego wydania.

## Izolowany preview do fizycznego Telegrama
1. W prywatnym środowisku QA wybierz **dokładny head PR-a**, potwierdź `git rev-parse HEAD`, zastosuj Node 22 i `npm ci`. Uruchom `npm run build:tactical-ops` i `git diff --exit-code -- js/tactical_ops.js js/boot_loaders.js`; nie publikuj przy różnicy.
2. Podaj statyczny frontend pod HTTPS i sparuj go z już istniejącym izolowanym backendem QA. Osobny bot Mini App i jego launch URL, testowe konta, oddzielny katalog zapisów i ledger. Nie używaj głównego bota, domeny produkcyjnej, danych właściciela ani produkcyjnego API. Przed walką potwierdź w żądaniach sieciowych host QA i konto testowe. Sama paczka ani PR nie tworzą działającego linku Telegram.
3. Sprawdź na fizycznym Androidzie i iOS przy natywnym pasku Telegrama: Command i wznowienie zaakceptowanej próby bez ponownego deployu; Campaign (zwinięte Rewards i poprawny licznik); Legacy (tylko odblokowane filmy, bez zapisu); obrót i powrót aplikacji z tła; brak zasłonięcia nagłówka/dolnego CTA.
4. Przejdź na testowym zapisie briefing → Cold/Dead Air → finał. Porównaj przed i po rzeczywisty stan i nagrodę; retry nie przyznaje jej drugi raz. Sprawdź Signed Report i zachowanie technicznych szczegółów, CTA powrotu, skip i reduced motion. Osobno potwierdź stare konto oraz Dev Fresh. Zapisuj runy i receipts wyłącznie dla syntetycznych kont, bez wklejania tokenów.
5. Jeżeli CI/próba mobilna są czerwone albo base PR zmieniła się: wstrzymaj merge, odśwież względem main i powtórz dotknięte testy. Osieroconych zapisów bez workera nie naprawia ta gałąź; Resume RC2 pozostaje oddzielne.

## Kolejność akceptacji
Dokładny head i pełna CI → prywatny build QA i test fizyczny → wyraźna akceptacja właściciela → ręczny merge wyłącznie tego PR-a. Sprawdź połączenie hosta i politykę automatycznego wdrożenia przed kliknięciem merge. Nie przyjmuj, że zielony stan PR oznacza zgłoszenie do produkcji, udany rollout lub zgodę na rollout. Nie dołączaj gałęzi badawczej Battlefield V2 do głównego PR-a.
