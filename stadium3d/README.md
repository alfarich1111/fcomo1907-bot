# Стадион «Джузеппе Синигалья» в 3D: итоги 2026

Модель на three.js: здания, трибуны, берег и рельеф взяты из OpenStreetMap и карт высот. Из одной сцены собираются фильм 1080×1350 и интерактивная страница.

- Цифры и подписи: `src/content.js`. Полёт камеры и тайминг: `src/tour.js`.
- Модель: `src/stadium.js` (стадион), `src/world.js` (озеро, город, горы), `src/boards.js` (шесть экранов и финал).
- Страница: `src/page.html`, `src/page.js`. После облёта стадион открыт: `src/walk.js` (ходьба, полёт, касание любого места).

Сборка (нужны `three@0.170`, `esbuild` в папке `node_modules`, Playwright с Chromium, ffmpeg, numpy, scipy):

```
node build.mjs <node_modules>             # dist/video.html и dist/index.html
node shot.mjs <папка> 1080 1350 13 24     # отдельные кадры для проверки
node render.mjs <папка> 0 4               # кадры фильма, части 0..3 можно считать параллельно
python soundtrack.py track.wav            # звук, синтезирован целиком, без чужих записей
python soundtrack.py film.wav song.wav page.wav   # то же с готовой песней (120 ударов в минуту), саму песню в репозиторий не кладём
```

Придумано, в реальности этого нет: экран над Curva Monumento, буквы на крыше главной трибуны, табло над Curva Ovest, каменные цифры. Высота многих домов взята примерно.

Данные карты: © участники OpenStreetMap (ODbL).
