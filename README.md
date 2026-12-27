# WC-idő követő

Önálló webalkalmazás (PWA) WC-n töltött idő követésére, két kategóriában:
**Munkahely** és **Máshol**.

- Időmérés indítás/leállítás gombbal (az állapot böngésző-újraindítás után is megmarad)
- Összesítés: ma / hét / hónap / év, idő és alkalom szerint
- A munkahelyi idő forintértéke a beállított nettó havi fizetés és havi munkaóra alapján
- Kézi rögzítés, bejegyzések törlése
- Export/import (JSON) és teljes nullázás
- Minden adat kizárólag a készüléken, a böngésző helyi tárolójában (localStorage) él

## Telepítés telefonra

1. Nyisd meg az alkalmazás GitHub Pages címét a telefon böngészőjében.
2. iPhone (Safari): Megosztás → **Hozzáadás a Főképernyőhöz**.
3. Android (Chrome): menü → **Alkalmazás telepítése** / Hozzáadás a kezdőképernyőhöz.

Az alkalmazás internet nélkül is működik (service worker gyorsítótár).
