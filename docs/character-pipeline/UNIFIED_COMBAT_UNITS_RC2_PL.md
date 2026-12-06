# Unified Combat Units RC2 · Default i Lunar Howl

RC2 nadbudowuje zaakceptowany Unified RC1 bez cen, zapisu stanu, zmian backendu lub walki.

- Świeży profil zwraca `skin: null`; Tactical Foundation niezależnie raportuje `playerIdentity.skinKey = default`. Backend traktuje pusty wyposażony identyfikator jako Default. Kupowany Lunar Howl ma osobny klucz katalogowy `lunarhowl` i w bazie kosztuje 2500 Bones. Frostborn bez zmian: 3500 Bones. Wspólna jest wyłącznie referencja do plików renderera.
- Host przekazuje do rendererowej tożsamości klucz bezpośrednio z odpowiedzi aktualnej sesji. Null potwierdza Default. Nie odgaduje go z nazwy portretu, galerii, nieaktualnych danych ani pustego profilu przed uwierzytelnieniem.
- Default/Lunar Howl mają jeden cache 4 atlasów. Pozostałe skiny nie pobierają ich. Pozostaje fallback podczas ładowania, błędu oraz dla nieobsługiwanych skinów.
- Osiem wejściowych sprite’ów pochodzi z `ALPHA_HUSKY_DEFAULT_COMBAT_SPRITE_KIT_V1.zip`, SHA-256 `558cbdae7a08eb4b2f101f6ec9e2b303e6d3826e017cea05cbf4b93ffbe2967d`. Cztery podpisane kierunki skontrolowano wizualnie. Strike, Rend, Hit i klęcząca Defeat pokazują prawy kierunek ¾, więc tylko Right używa autorskich póz. Inne kierunki wykorzystują już przyjętą deformację 2.5D (bez odbijania asymetrycznej grafiki). Ruch i contact nie zmieniają mechaniki ani zegara walki.
- Frostborn, Blood Moon Whisper, HOUNDS, ich kierunki i zmiany RC1 pozostają w tym samym systemie. Specyfikacja Disruptor Signal Pulse i Courier Tactical Sprint jest oddzielnym briefem do późniejszej produkcji, nie nowym kodem, systemem ani gameplayem.

```sh
python3 tools/build_default_combat_kit.py /path/to/DEFAULT_COMBAT_SPRITE_KIT_V1 images/tactical_ops/default_combat_v1
npm run build:tactical-ops
COMBAT_QA_RC2=1 COMBAT_TAPE=tools/fixtures/combat-presentation/dead-air-staged.json \
  COMBAT_VARIANTS='[{"v":"A","w":390,"skin":"default"},{"v":"B","w":390,"skin":"default"},{"v":"B","w":320,"skin":"default","motion":"reduce","rejoin":true}]' \
  node tools/combat_presentation_qa/verify_ab.mjs
node tools/combat_presentation_qa/verify_unified_courier.mjs
```

## Final: dwa keypose HOUNDS

Źródło: ALPHA_HUSKY_HOUNDS_COMBAT_KEYPOSES_V1.zip (SHA-256 49dc116b99c5bc6d8e9f2d3327e5f2deac1748384b97ff06c4ffd12f3e9249c4). Dwa WebP zachowane bajt w bajt; to 98 798 B łącznie.

- Disruptor: lateralna poza na istniejącej bramce release zaakceptowanego Pulse Shot / Signal Jam, bez dodatkowego timera, VFX lub trafienia. Zmieniona flaga presentation-only, nie snapshot, rozliczenie ani komenda.
- Courier: lateralna poza tylko podczas aktywnego potwierdzonego odcinka Combat Motion V2, z jego istniejącą pozycją i orientacją. Nie pokazuje ataku i nie zmienia zasięgu, tempa, blockerów ani czasu dostępności inputu.
- Dwa oryginały są prawostronne. Lewa strona korzysta z odbicia pojedynczej mechanicznej pozy, pionowa z dotychczasowych oryginałów. Poza jest nakładką na niezmieniony token; alternatywa pozostaje widoczna do chwili zdekodowania obrazu i przy błędzie albo reduced motion. Pełne spritesheety: osobny brief V2, nie część RC2.
