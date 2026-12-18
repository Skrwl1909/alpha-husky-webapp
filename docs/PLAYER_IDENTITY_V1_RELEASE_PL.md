# Unified Player Identity V1 — końcowe dopracowanie

**Status:** lokalny kandydat do review. Bez pusha, merge’a, wdrożenia, restartu,
przebudowy APK ani dodatkowych GitHub Actions.

## Co wchodzi

- 18 dopuszczonych identyfikatorów skina, **17 zestawów graficznych**:
  `default` i `lunarhowl` korzystają z tej samej zaakceptowanej pary awatar/bust,
  ale pozostają różnymi identyfikatorami wyposażenia. `coldncursed_warden`
  to podgląd, nie 19. dostępna tożsamość.
- Wszystkie 17 zestawów porównano przed/po w rzeczywistych rozmiarach CSS
  24, 32, 40 i 48 px, bez powiększania zrzutu. Dziewięć słabiej czytelnych
  awatarów przekadrowano z tych samych przypiętych materiałów. Osiem avatarów,
  wszystkie busty, kolory, maski i orientacja oczu Howlera bez zmian.
  Nie wyostrzano ani nie domalowywano rysów. Przy 24 px u kapturów głównym
  wyróżnikiem pozostaje kształt kaptura i barwa, nie czytelność rysów jak w profilu.
- Pet Arena Hall: istniejący wizerunek kompana stanowi główny element podium.
  Mniejszy awatar obok nazwy identyfikuje właściciela. Nazwa nie konkuruje z
  miejscem, wynikiem ani potwierdzeniem starcia. Pokazany jest aktualnie
  wyposażony kompan, **nie** próba odtworzenia kompana, który zdobył punkty.
- Tactical Arena: dokładny aktualny backend przekazuje realnych rywali wyłącznie
  jako `Player build …` lub `Player squad`; nie ma publicznego trybu nazwanego
  ani zgody na skojarzenie wyglądu z aliasem. Staging i ranking nie przypisują
  im skina. Stare walki zachowują zapis, a nie wygląd bieżącego profilu.
  Nie przenosimy publicznej tożsamości z Pet Arena ani profilu społecznościowego.
  Z tego powodu nie ma osobnego patcha backendu Tactical Arena.
- Wciąż poza zakresem: sezonowość, legacy avatar zmieniający statystyki, migracja
  danych, nadpisanie replayów, komunikaty z historycznych rekordów Mailbox/Pack
  oraz oddzielny generator kart serwerowych Telegrama.

## Minimalne wdrożenie (dopiero po osobnym GO)

1. Potwierdź aktualny `main` i drift względem wskazanych baz FE i BE. Zweryfikuj
   kod i sumy paczki. Merge `main` frontendu może uruchomić produkcyjny Vercel:
   zgoda na publikację musi obejmować ten efekt. Zachowaj aktualne ustawienia
   wyłączające nowe Actions i nie uruchamiaj ręcznie workflow.
2. **Najpierw FE.** Sprawdź właściwy commit Vercel, dostępność nowych assetów,
   Hub/Squad i Pet Arena na starym BE. Stary serwer bez dodatkowej tożsamości
   nadal pokazuje działające podium i wejście w podgląd, tylko bez nowych danych.
3. **Następnie opcjonalna projekcja BE Pet Arena**, osobna zgoda właściciela.
   Przed operacją sprawdź, że dwa istniejące moduły na VPS zgadzają się
   bajt w bajt z bazą w `BACKEND_RUNTIME_SHA256SUMS.txt`, że nazwa nowego
   pliku jest wolna, oraz że nie ma niezakończonych płatnych walk lub settlementów.
   Prowadź standardowe dla projektu wygaszenie i zatwierdzony checkpoint,
   wykonaj prywatny backup plików z trybem dostępu, zastosuj wyłącznie trzy
   zatwierdzone moduły produkcyjne, potwierdź ich sumy i wykonaj jeden kontrolowany
   restart. Jeżeli pliki lub warunki nie zgadzają się, zatrzymaj wdrożenie.
   Paczka do review nie jest instalatorem VPS. Nie zmieniaj bazy, flag, harmonogramu
   ani launcherów.
4. Po restarcie: health 200, brak danych po odmowie autoryzacji, w autoryzowanej
   Pet Arena nazwany rywal pokazuje osobno skina właściciela i kompana. Anonimowy
   podgląd nadal nie identyfikuje właściciela. Nie rozpoczynaj nowej walki.

## Minimalny rollback

- **Tylko FE:** przywróć ostatni sprawdzony deployment Vercel o przetestowanej
  zgodności ze starym BE. Obecnie przypięty punkt powrotu z poprzedniej
  weryfikacji: `5328957f`. Przywróć spójną wersję plików, loadera i assetów.
  Stary klient ignoruje addytywne pola, więc nie wymaga restartu backendu.
- **Tylko BE:** przywróć dwa oryginalne moduły z przygotowanego backupu,
  usuń wyłącznie nowo dodany moduł projekcji i wykonaj standardowy kontrolowany
  restart awaryjny. Sprawdź sumy, health i nazwany podgląd bez nowych pól. Nie
  cofaj danych, historii, rankingów ani zapisów aktywności. Nie ma migracji do
  odwracania. Jeżeli problem ogranicza się do wyglądu, najpierw cofnij FE.
- **Akceptacja S26:** porównaj zmianę już posiadanego skina w Hubie, profilu i
  składzie. Otwórz Hall i nazwany podgląd, porównaj z anonimowym rywalem,
  potem otwórz istniejący replay. W Tactical Arena alias ma pozostać neutralny.
  Nie wystarczy widok testowy w Chromium; nie trzeba rozpoczynać bitwy.

Źródło decyzji o prywatności: dołączony audyt
`TACTICAL_ARENA_REMOTE_IDENTITY_BOUNDARY.md` z autoryzowanymi lokalnymi testami
prawdziwego handlera i danych SQLite; nie są to zapytania do produkcji.
