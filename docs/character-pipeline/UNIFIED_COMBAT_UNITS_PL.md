# Tactical Character Presentation V1 • Unified Combat Units

Warstwa obrazu nad zaakceptowanymi zdarzeniami Combat Motion V2. Backend, mapa logiczna, sterowanie, statystyki, progresja i payout są poza zakresem. Baza to Integrated Production RC1 oraz zaakceptowany Frostborn 2.5D. Funkcje 3D zachowano bez zmian.

## Źródła

- Frostborn: zaakceptowane atlasy 4 × 640×736, bez zmian w plikach.
- Blood Moon Whisper: oryginalny pakiet `alpha_husky_blood_moon_whisper_directional_v1_optimized.zip`, SHA-256 `f4e786f2d531551f2146cd17644ad25f1262c77d088016d318d5369dacb1f77d`. Cztery oryginalne kierunki. Reużyto algorytmu Frostborna do 2.5D; nie użyto portretu katalogowego. Kanoniczny klucz wyposażenia: `bloodmoon_whisper`. Tylny półksiężyc pochodzi z oryginalnego zestawu, którego README nie traktuje go jako rozstrzygniętej referencji.
- HOUNDS: komplet 20 kierunkowych WebP używany już przez Tactical Ops. W repo zachowano niezmienione `skirmisher_lunge.webp`, `bulwark_heavy_impact.webp`, `marksman_firing.webp` z merge PR #297 `d3c53ce4`. Istniejący poziomy strip Skirmisher ma priorytet, a jego poza #297 jest alternatywą kontaktową, jeśli strip nie jest dostępny. Ranged Marksman i Bulwark wykorzystują istniejące boczne pozy przy zaakceptowanym kontakcie. Mapowanie boków Disruptora skorygowano według faktycznej orientacji pyska (bez przerabiania plików). Przód/tył nie podszywa się pod boczną geometrię.

## QA

```sh
npm run build:tactical-ops
COMBAT_QA_UNIFIED=1 COMBAT_TAPE=tools/fixtures/combat-presentation/dead-air-staged.json \
  COMBAT_VARIANTS='[{"v":"A","w":390,"skin":"bloodmoon_whisper"},{"v":"B","w":390,"skin":"bloodmoon_whisper"},{"v":"B","w":320,"skin":"bloodmoon_whisper","motion":"reduce","rejoin":true}]' \
  node tools/combat_presentation_qa/verify_ab.mjs

node tools/combat_presentation_qa/verify_unified_courier.mjs
```

A zachowuje zaakceptowanego Frostborna i dotychczasowe HOUNDS. A dla Blood Moon Whisper zachowuje dawny fallback, ponieważ nie było animowanego Blood Moon w tej bazie. Zapis Courier to izolowane odpowiedzi rzeczywistego gateway, bez stanu kont produkcyjnych.
