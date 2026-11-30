# Nästa buss

En mobilanpassad PWA för direktbussar mellan Järla station vid Järla Sjö och Slussen. Välj **Till Slussen** eller **Hem till Järla** högst upp. Appen följer enhetens ljusa eller mörka läge.

## Kör lokalt

Öppna en terminal i projektmappen, där `index.html` ligger, och kör:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Öppna [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Python används bara för att servera de statiska filerna lokalt. Webbläsaren hämtar avgångarna direkt från SL och behöver internet. Stoppa servern med Ctrl+C.

PWA-installation kräver en kompatibel webbläsare och HTTPS eller localhost. Använd webbläsarens installationsmeny där den finns. På iPhone öppnar du appen i Safari och väljer **Dela → Lägg till på hemskärmen**. För att öppna appen på en separat mobil behöver den först serveras på en HTTPS-adress som mobilen når.

## Avgångsdata

- [SL Transport hos Trafiklab](https://www.trafiklab.se/api/our-apis/sl/transport/) är ett nyckelfritt API. Hållplats-ID `9429` är **Saltsjö-Järla**, med aliaset **Järla station**. Slussens ordinarie plats-ID är `9192`.
- Avgångsanropet använder `transport=BUS` och ett prognosfönster på två timmar. Livekontrollen visade linjerna 409, 414 och 422 i riktning 2 mot Slussen. Appen filtrerar på buss och destinationen Slussen, eftersom riktningskoden är knuten till respektive linje. Den hoppar över inställda och passerade avgångar.
- För hemresan jämför appen tur-ID, linje och riktning i prognoserna för Slussen och Järla station. En tur visas om SL:s prognoser visar samma tur först från Slussen och sedan vid Järla station. Hur många turer som kan visas beror på vad SL returnerar för båda hållplatserna. Detta verifierades i webbläsaren med linje 409, 414 och 422.
- Appen sorterar efter prognostid med tidtabellstid som reserv. Tider visas i Europe/Stockholm. Förseningar visas avrundade till hela minuter.
- Data hämtas var 30:e sekund medan appen är synlig. Vid nätverksfel märks tidigare hämtade uppgifter som äldre och avgångar försvinner när deras tid passerar. Om SL returnerar en tom prognos visas ett separat tomläge. Appens filer kan öppnas offline efter första lyckade besöket. Gamla avgångsdata sparas bara i minnet medan appen är öppen.
- SL svarade med HTTP 200 och `Access-Control-Allow-Origin: *` vid ett testanrop med en GitHub Pages-origin. Webbläsartestet lokalt visade fyra riktiga avgångar med linje, tid och försening.

## GitHub Pages

Lägg projektmappens innehåll i roten på ett publikt GitHub-repo när du vill publicera. Inkludera den dolda filen `.nojekyll`. Välj **Settings → Pages → Deploy from a branch** och välj din huvudgren och **/(root)**. Appens relativa filvägar fungerar även under en reposökväg som `/nasta-buss/`. GitHub Pages kan servera filerna direkt utan byggsteg. Höj cacheversionen i `sw.js` när du publicerar ändringar i appfilerna.
