# Tactical Character Presentation V1 • Frostborn

Prototyp frontendowy na bazie Integrated Production RC1, nie kandydat do wdrożenia.

- Art uruchamia tylko kanoniczny klucz wyposażonego skina z aktualnego profilu oraz właściwy slot `alpha`. Galeria, URL, przydomek, tekst buttona i jednostki towarzyszące nie aktywują artu.
- Cztery kierunki mają niezależne dopasowanie optyczne. Zgodnie z oględzinami oryginałów asset nazwany `left` pokazuje plecy, a `back` patrzy w lewo. Nie stosujemy mirroringu asymetrycznego stroju.
- Generowane offline klatki pochodzą wyłącznie z dostarczonych WebP. Praca nóg, przeniesienie ciężaru, wyprzedzenie ramion i złożenie sylwetki po trafieniu to deformacja 2D, nie rig ani nowo narysowana animacja klatka po klatce. Silniejszy Rend ma osobną antycypację, kontakt i odzyskanie postawy. Brak wymyślonej broni.
- Render ruchu używa istniejących potwierdzonych ścieżek Combat Motion V2, w tym zakrętów. Atak korzysta z istniejących FX oraz tej samej bramki kontaktu co obrażenia, a reakcja i upadek z istniejącego zdarzenia i ujawnionego HP. Bez wpływu na kliknięcia, dozwolone akcje, serwer lub wynik.
- Pełne cztery arkusze są pobierane dopiero w bitwie i tylko dla wyposażonego Frostborna. Do czasu załadowania oraz przy błędzie działa istniejąca prezentacja. Reduced motion zachowuje art bez dodatkowej animacji.
- Bez zmian rigów, Blackglass, backendu ani ścieżek produkcyjnych.

## Lokalne wykonanie

```sh
python3 tools/build_frostborn_25d.py /path/to/03_original_sprite_reference images/tactical_ops/frostborn_v1
npm run build:tactical-ops
COMBAT_QA_FROSTBORN=1 COMBAT_TAPE=tools/fixtures/combat-presentation/dead-air-staged.json \
  COMBAT_QA_SERVE=1 node tools/combat_presentation_qa/verify_ab.mjs
```

Otwórz wydrukowany adres /guide. Oba warianty mają ten sam skórkowy profil testowy i włączony Combat Motion V2. A pokazuje oryginalną prezentację, B podłącza Frostborna, a reszta działa identycznie. Zapis jest prawdziwą przechwyconą sesją izolowanego workera/gateway, przypiętą do kolejności legalnych komend. To nie jest live backend. Instrukcja nie zmienia stanu produkcji.
