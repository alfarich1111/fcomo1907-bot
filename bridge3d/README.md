# Stamford Bridge 3D: 2026-yil yakunlari (CHELSEA UZ)

three.js modeli: binolar, yo‘llar va Temza OpenStreetMap ma’lumotidan olingan. Bitta sahnadan 1080×1350 film ham, interaktiv sahifa ham yig‘iladi. `stadium3d/` (Como) loyihasining davomi, `util.js` o‘sha papkadan olinadi.

- Raqamlar va yozuvlar: `src/content.js`. Kamera parvozi va vaqtlar: `src/tour.js`.
- Model: `src/stadium.js` (stadion), `src/world.js` (London, Temza), `src/boards.js` (klubning olti joyi va final), `src/channel.js` (kanal yili: jadval, oylar, postlar).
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

Haqiqatda yo‘q, o‘ylab topilgan: tomlardagi ikki katta ekran, West Stand tomidagi harflar, bannerlar, maydondagi raqamlar. Ko‘p uylarning balandligi taxminiy.

Xarita: © OpenStreetMap ishtirokchilari (ODbL).
