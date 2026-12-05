# Tactical Ops Combat Motion V2 · osobny RC frontendowy

Baza: aktualne scalone V3, 755adae2eee97a9e43036a5fda2a9e981282918b. Nie zawiera Active Operations RC2, First Session ani Battlefield V2. Zachowuje oryginalny HUD, reguły, wejścia, reset, projekcję siatki, zapisy, backend, loot i ekonomię.

- Odbiornik prezentacji czyta wyłącznie zaakceptowane ramki nowej komendy; ten sam run/revision/frame nie odtwarza ruchu ponownie. Wczytanie stanu nie jest zdarzeniem ruchu. Snapshot i kolejność są identyczne z V3.
- Worker potwierdza zmianę komórki i zdarzenie MOVE. Nie przesyła komórek pośrednich. Renderer wylicza tylko prezentacyjną, ortogonalną trasę BFS na tej samej siatce z uwzględnieniem przeszkód i limitu ruchu. Nie jest to dowód unikatowej ścieżki wykonanej po stronie serwera. Przy niespójnej lub nieobsługiwanej trasie stosuje V3.
- Tkankę ruchu tworzą istniejące kierunkowe sprite’y tam, gdzie istnieją, istniejący ruch pionowy sylwetki oraz per‑odcinkowy ruch i zwrot. Nie zawiera nowych cykli chodu, assetów ani areny 3D. Skórki, portrety i jednostki bez gotowego zamiennika zachowują swoją tożsamość; nigdy nie podstawiamy Bulwarka za innego przeciwnika.
- CSS transformacja renderowana przez Web Animations nie modyfikuje oddzielnych hitboksów. Zwykłe ruchy nie dodają oczekiwania przed kolejną komendą. W hybrydowej ramce „ruch + atak” do 256 ms fazy ruchu poprzedza istniejący zegar kontaktu; nie zmienia on wartości ani kolejności zdarzeń. Domyślna warstwa V3 rozgrywa skutki w tej samej kolejności. Sprawdzimy odczuwalność tej krótkiej fazy w Telegramie przed rolloutem.
- Howler STRIKE/REND i reakcje konkretnego Bulwarka w Dead Air używają zatwierdzonych atlasów RC4 z momentem kontaktu zsynchronizowanym z otrzymaną zmianą HP. Cztery używane WebP to ok. 194 kB, ładowane po wejściu do Dead Air, a nie na War Table. Brak dekodowania/assetu wraca do V3 i nigdy nie blokuje gry. Bez Web Animations lub z Reduced Motion nie ma nowej trasy. Trening, Last Howl i osobna ścieżka replay OP03 zachowują dotychczasową prezentację.
- Kod jest w prawdziwym store i rendererze Tactical Ops, nie wymaga WebGL ani RC5. Publiczna aplikacja nie dostaje nowego parametru URL, flagi backendowej ani ustawienia VPS. Build gałęzi odtwarza wariant B w obsługiwanym środowisku; A/B działa wyłącznie jako lokalny test.

## Powtórzenie i test fizyczny

Node 22.23.5, `npm ci`, `npm run build:tactical-ops`; skompilowany JS i cache key muszą być identyczne z przypiętym commitem. `node --test tactical-ops-src/ui/combatPresentation/observer.test.mjs`. Użyj istniejącego harnessu `tools/combat_presentation_qa/verify_ab.mjs` z `COMBAT_TAPE=tools/fixtures/combat-presentation/dead-air-staged.json` (lub Direct); `node tools/combat_presentation_qa/verify_survival_motion.mjs` odtwarza zakres ruchu i różnych ataków w Squad Survival. Dane wejściowe to syntetyczne izolowane konto i odpowiedzi prawdziwego workera. A/B nie komunikują się z produkcyjną siecią. To Chromium, nie natywny Telegram.

W izolowanej Mini App użyj poprzedniego V3 A i przypiętego buildu B z tym samym backendem QA. Na Androidzie i iOS sprawdź: 2–3 komórki i zakręt ruchu w obie strony, nieprzesunięty hitbox, ruch wroga, trafienie, dobicie, ruch po 3–4 kolejnych akcjach, no-motion, obrót, background/foreground, powrót w ten sam run i rozliczenie bez ponownej wypłaty. Na ograniczonej sieci potwierdź, że brak WebP nie blokuje sterowania i że obraz przeskakuje do potwierdzonego stanu zamiast odtwarzać stary ruch. Zapisz urządzenie, wersję Telegrama i zwięzłe nagranie. Brak testu fizycznego lub czerwone CI oznacza HOLD, a nie zgodę na publikację.

## Rollback

Zmień tylko frontend na pełny build ostatniego V3 z 755adae2; nie mieszaj pojedynczych plików cache. Nie cofnij backendu, danych, flag, rozliczeń ani nagród. Na zaakceptowanym ruszonym runie sprawdź w V3 aktualną rewizję i ten sam receipt.
