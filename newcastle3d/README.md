# St James’ Park 3D: 2026-yil yakunlari (@newcastleuzbekistan)

three.js modeli: binolar, yo‘llar, Tyne daryosi va ko‘priklar o‘rni OpenStreetMap ma’lumotidan olingan. Bitta sahnadan 1080×1350 film ham, interaktiv sahifa ham yig‘iladi. `bridge3d/` (Chelsea) va `etihad3d/` (Man City) loyihalarining davomi, `util.js` `stadium3d/` papkasidan olinadi.

- Raqamlar va yozuvlar: `src/content.js`. Kamera parvozi va vaqtlar: `src/tour.js`.
- Model: `src/stadium.js` (stadion), `src/world.js` (Newcastle va Gateshead, daryo vodiysi, yettita ko‘prik, Leazes Terrace, Castle Keep, sobor, Grey’s Monument, Baltic, Glasshouse), `src/boards.js` (klubning olti joyi va final), `src/channel.js` (kanal yili: jadval, oylar, postlar).
- Sahifa: `src/page.html`, `src/page.js`. Parvoz o‘zi boshlanadi, oxirida «Qaytadan ko‘rish» yoki «Stadionni ko‘rish»: `src/walk.js` (yurish, uchish, istalgan joyga teginish).

Yig‘ish (`three@0.170` va `esbuild` bor `node_modules`, Chromium bilan Playwright, ffmpeg, numpy, scipy, shapely kerak):

```
python prepare_data.py <osm papkasi>              # src/data.json
python prepare_assets.py <node_modules> <rasmlar> # src/assets.json
node build.mjs <node_modules>                     # dist/video.html va dist/index.html
node shot.mjs <papka> 1080 1350 13 24             # tekshirish uchun alohida kadrlar
node render.mjs <papka> 0 4                       # film kadrlari, 0..3 qismlarni parallel hisoblash mumkin
node credit.mjs credit.png                        # filmning oxiridagi xarita mualliflari yozuvi
python soundtrack.py film.wav song.wav page.wav   # qo‘shiq (120 bpm) va stadion tovushlari; qo‘shiqning o‘zi repoga qo‘yilmaydi
node poster/make.mjs <rasmlar> <papka>            # ikkita statistika posteri: klub yili va kanal yili, 2160×2700
node site.mjs <manzil> <rasm>                     # dist/site: oddiy sayt uchun sahifa, havola rasmi bilan
```

Haqiqatda yo‘q, o‘ylab topilgan: tomlardagi ikki katta ekran, Milburn Stand tomidagi harflar, bannerlar, maydondagi raqamlar va ustunlar, Tyne ustidagi «2026», o‘rindiqlardagi yozuvlar. Taxminiy: ko‘p uylarning balandligi, stadion o‘lchamlarining bir qismi, vodiy qiyaligi, ko‘priklarning mayda qismlari; xaritadagi hudud chetidagi uylar o‘ylab qo‘yilgan.

Raqamlar 2026-yil 31-dekabr holatiga. Klub: barcha rasmiy o‘yinlar. Kanal: t.me/s/newcastleuzbekistan ochiq sahifasidan sanalgan (Toshkent vaqti, o‘chirilgan postlarsiz).

Xarita: © OpenStreetMap ishtirokchilari (ODbL).
