# Alpha Husky: First Session Closure V1

**Zakres:** wyłącznie prezentacja i sterowanie po stronie frontendu. Piny bazowe: frontend `74e90ce761be6530abadb7a98ee201390a446911`, backend `05b1ac5cf7c526d5cef4de0671e1ce20ace8b4e1` (oba po merge Phase 2). Bez zmian zasad ekonomii, autorytetu, Lore Bible, mediów, kampanii i Last Howl.

## Ścieżka nagrody
- **First Signal** przyznaje starter za ukończenie sygnału. To nie jest zwycięstwo bojowe.
- **Contact, Split Contact, Pack Link i finał Foundation** są czterema treningami. Serwer zapisuje checkpointy, nie przyznaje za ich wyniki stałych materiałów, kredytów kampanii ani nagród Phase 2.
- Po zapisie finału War Table pokazuje bezpośredni następny krok. Jeśli stan serwera udostępnia **First Upgrade Supply**, prowadzi do briefingu Relay Recovery i pokazuje potwierdzony warunek +8 Scrap. Jeśli tej oferty nie ma, pokazuje rzeczywistą pierwszą misję Broken Signal, **Breach**. Gdy oferta istnieje, Breach pozostaje alternatywą. Kliknięcie nie rozpoczyna walki ani nie pobiera nagrody. Nie obiecujemy ulepszenia z samego Breach.
- Standardowe autorytatywne Relay Recovery płaci w teście +8 EXP i +16 Bones. Odrębne istniejące ścieżki materiałów: kwalifikujący się świeży Browser Guest miał +8 Scrap z First Upgrade Supply; podpisana lokalna natywna ścieżka Telegram miała +12 Scrap z First Recovery. Obie ścieżki sprawdzono osobno, zwycięstwo oraz retry na replayu receipt, bez podwójnej wypłaty. Nie sumują się. Zwykłe konto Telegram nie otrzymuje wyjątku gościa od rotacji Field Ops.
- Na obu odizolowanych kontach Forge naprawdę wykonał Rustfang Lv.1 → Lv.2 za 24 Bones i 8 Scrap. W kontrolnym przypadku Breach +20 EXP/+8 Scrap/+0 Bones nie sfinansowało upgrade’u przy 18 Bones; limit działał poprawnie.

## Naprawione w RC
- Finał treningu opisany jako ukończenie treningu, z wyraźnym następnym krokiem po zapisie. Nie twierdzi, że ukończono OP01. Tekst ponowienia odnosi się do treningu, a właściwa kampania zachowuje swój kanon i receipts.
- Puste/niedozwolone dotknięcie przy wybranej umiejętności nie kasuje celowania; pokazuje informację i zachowuje podświetlone legalne cele oraz przyciski sterowania. Cancel/Escape działają świadomie. Mechaniki, zasięg/obliczenia i hitboxy rozgrywki bez rozszerzania.
- Pierwszy Escape zamyka Atlas i przywraca fokus, dopiero drugi zamyka Tactical Ops. Mapa nie przejmuje przycisków dolnej nawigacji; opuszczenie mapy sprząta jej warstwę, ponowne wybranie mapy zachowuje wybrany region.
- Hub nie zostaje bezterminowo na „Synchronizing…”. Pokazuje stan/próbę ponowienia; późna poprawna odpowiedź nadal może odświeżyć dane. My Pets inicjuje odczyt prawdziwej listy także przy wejściu bez pośredniego otwierania modułu. Błąd i brak zwierzęcia są odrębnymi stanami. Dane kosmetyczne nie blokują pokazania Husky Pup z autorytatywnej odpowiedzi.
- Podsumowanie First Signal odróżnia potwierdzone **+1 Strength** od wartości samego slotu w Loadout. Nie zmieniono statystyk.
- Publiczny start nie pokazuje Battlefield Lab bez dotychczasowego jawnego trybu QA, usunięto mylące stare etykiety QA z OP03 i publiczną etykietę Testnet przy Dojo. Zachowano tekst przysięgi **RUG-NEVER**, mapowe identyfikatory/wymagania i ochronę historii. Świeży gość ma własne pole callsign bez gotowej technicznej nazwy; synchronizowany istniejący profil nie jest nadpisywany.

## Niepotwierdzone / poza zakresem
- Nie odtworzono osobnego zgłoszenia „klik mapy wymaga przeładowania” po opóźnieniu katalogu; nie wprowadzono spekulatywnej naprawy. Potwierdzone zasłanianie nawigacji naprawiono.
- Test SDK/autoryzacji Telegram używał lokalnego podpisu testowego i Chromium, nie fizycznego Telegram WebView. Protokół fizyczny: świeże izolowane konto na osobnym bocie HTTPS; wybór callsign i First Signal; cztery treningi i nowy CTA; rzeczywiste rozliczenie; upgrade, zamknięcie/wznowienie Mini App; sprawdzenie całej rotacji bez dopisywania wyjątków dla kont.
- Rekonstrukcja mechaniki bojowej nie jest pomiarem retencji ani czasu prawdziwego nowego gracza. Nie zmieniono trudności, presji starcia ani dalszej treści.
