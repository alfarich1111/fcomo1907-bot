# Etihad Stadium 3D: 2026-yil yakunlari (@Mancityuzinfo)

three.js modeli: binolar, yo‘llar, Ashton kanali va shahar markazi minoralari OpenStreetMap ma’lumotidan olingan. Bitta sahnadan 1080×1350 film ham, interaktiv sahifa ham yig‘iladi. `bridge3d/` (Chelsea) loyihasining davomi, `util.js` `stadium3d/` papkasidan olinadi.

- Raqamlar va yozuvlar: `src/content.js`. Kamera parvozi va vaqtlar: `src/tour.js`.
- Model: `src/stadium.js` (stadion), `src/world.js` (Manchester, Academy Stadium, piyodalar ko‘prigi, Co-op Live, velodrom), `src/boards.js` (klubning olti joyi va final), `src/channel.js` (kanal yili: jadval, oylar, postlar).
- Sahifa: `src/page.html`, `src/page.js`. Parvoz o‘zi boshlanadi, oxirida «Qaytadan ko‘rish» yoki «Stadionni ko‘rish»: `src/walk.js` (yurish, uchish, istalgan joyga teginish).

Yig‘ish (`three@0.170` va `esbuild` bor `node_modules`, Chromium bilan Playwright, ffmpeg, numpy, scipy, shapely kerak):

```
python prepare_data.py <osm papkasi>              # src/data.json
python prepare_assets.py <node_modules> <rasmlar> # src/assets.json
node build.mjs <node_modules>                     # dist/video.html va dist/index.html
node shot.mjs <papka> 1080 1350 13 24             # tekshirish uchun alohida kadrlar
node render.mjs <papka> 0 4                       # film kadrlari, 0..3 qismlarni parallel hisoblash mumkin
node credit.mjs credit.png                        # filmning oxiridagi xarita mualliflari yozuvi
python soundtrack.py film.wav song.wav page.wav   # qo‘shiq (113 bpm) va stadion tovushlari; qo‘shiqning o‘zi repoga qo‘yilmaydi
node site.mjs <manzil> <rasm>                     # dist/site: oddiy sayt uchun sahifa, havola rasmi bilan
```

Haqiqatda yo‘q, o‘ylab topilgan: tomlardagi ikki katta ekran, Colin Bell Stand tomidagi harflar, bannerlar, maydondagi raqamlar va kuboklar, akademiya maydonidagi «2026», o‘rindiqlardagi yozuvlar. Ko‘p uylarning balandligi va stadion o‘lchamlarining bir qismi taxminiy. Shahar markazi minoralari to‘g‘ri yo‘nalishda, lekin ko‘rinib turishi uchun yaqinroq chizilgan (masofaning 0,62 qismi).

Xarita: © OpenStreetMap ishtirokchilari (ODbL).
