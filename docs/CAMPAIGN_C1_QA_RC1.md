# Campaign C1.0 QA RC1 — The Silent Route

**Status:** zamknięty lokalny vertical slice do kontrolowanej akceptacji urządzeniowej. Nie jest rolloutem publicznym.

## Zweryfikowane
- 37 testów backendu (real worker, strict user store, revision, token, izolacja, idempotency, flag OFF i blokady aktywnych runów).
- Cold Approach: legalna wygrana po 31 komendach, 7 rundach, 3 ocalałych; legalna porażka po 131 komendach w 59 rundach nie odblokowała historii.
- Przeglądarka Chromium 390 px: otwarcie, deploy, realny UI Skip, abandon + retry, refresh/resume, zwycięstwo wykonane legalnymi komendami workera przez lokalny QA harness, settlement przez rzeczywisty frontend, ACK, oba odczytowe warianty. Kontrola layoutu 320/390 px i konta spoza allowlisty.
- Zgodność historycznych projekcji OP01/02, startu i legalnego skip: identyczny hash baseline i candidate. Stary worker nietknięty.
- Installer w izolowanej kopii: BASE -> INSTALLED -> CANDIDATE, idempotentna instalacja, wymagane potwierdzenia, odtworzenie EOL + uprawnień, sentinel danych użytkownika nienaruszony, HOLD przy drift.
- Budget: NONE w każdym etapie.

## Ograniczenia
- QA środowisko zawiera fixture autoryzacji, historycznego ukończenia OP01/02 i rejestru 247; testy używają rzeczywistego silnika i transakcji zapisu, lokalnie Python 3.12 i Node 24. Nie potwierdzono live auth / urządzenia, pełnego CI, nowego artu ani deployu VPS.
- Test browser sprawdza realne połączenie UI + worker, ale pełna wygrana została zautomatyzowana komendami w harnessie, nie wszystkimi kliknięciami na planszy. Harness nie jest plikiem produkcyjnym.
- W QA UI użyto istniejącej mapy Dead Relay i zestawu testowego Alpha/CNC/Shadow. C1.0 nie jest końcowym balansem ani art direction OP03.
- Dead Air, Signed Report, canonical choice commit i alternatywna Tactical Simulation NIE są zaimplementowane. Pozostają zablokowane, bez obietnic nagród.
- Dla rollbacku zalecamy najpierw flag OFF, następnie zakończenie/porzucenie zaakceptowanych prób. Nie wykorzystuj downgrade do resetowania historii.

Pliki manifestu przypięte do backend main b94ceef... i frontend main 0990b9e...; SHA256SUMS obejmuje wszystkie pliki paczki. 
