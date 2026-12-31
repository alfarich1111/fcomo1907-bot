// Every number shown in the tour. Calendar year 2026, official matches (Serie A, Coppa Italia, Champions League).
// Checked: league totals = comofootball.com year review; all matches and scorers = match reports (95 goals add up).
export const YEAR = {
  all: { played: 49, won: 28, drawn: 11, lost: 10, gf: 95, ga: 44 },
  league: { played: 38, won: 23, drawn: 8, lost: 7, points: 77, inter: 88, ga: 31, cs: 17, avg: '0,82' },
  season: { place: '4-е место', when: '24 мая 2026: «Кремонезе» — «Комо» 1:4' },
  ucl: [
    { crest: 'leipzig', name: '«Лейпциг»', score: '4:1', res: 'Победа', where: 'дома, 10 сентября' },
    { crest: 'feyenoord', name: '«Фейеноорд»', score: '2:3', res: 'Поражение', where: 'в гостях, 14 октября' },
    { crest: 'manutd', name: '«МЮ»', score: '4:1', res: 'Победа', where: 'дома, 21 октября' },
    { crest: 'lens', name: '«Ланс»', score: '9:1', res: 'Победа', where: 'в гостях, 4 ноября' },
    { crest: 'aek', name: 'АЕК', score: '1:0', res: 'Победа', where: 'дома, 24 ноября' },
    { crest: 'betis', name: '«Бетис»', score: '0:0', res: 'Ничья', where: 'в гостях, 9 декабря' },
  ],
  uclLine: 'Лига чемпионов: 13 очков и 20 голов в шести матчах',
  scorers: [
    { card: 'douvikas', name: 'Дувикас', goals: 23 },
    { card: 'paz', name: 'Нико Пас', goals: 15 },
    { card: 'baturina', name: 'Батурина', goals: 12 },
    { card: 'da_cunha', name: 'Да Кунья', goals: 10 },
  ],
};
// The channel itself, 2025 against 2026: counted by the owner from the public page t.me/s/FComo1907, deleted posts not included.
export const CHANNEL = {
  subs: 1509,
  // name, 2025, 2026, change, highlighted
  rows: [
    ['Посты', 1653, 2069, '+25%'],
    ['Просмотры', 533600, 1038400, '+95%', 1],
    ['Просмотры на один пост', 323, 502, '+55%', 1],
    ['Реакции', 8025, 10431, '+30%'],
    ['Посты с 500+ просмотров', 76, 931, '×12', 1],
    ['Видео', 100, 61, '−39%'],
    ['Опросы', 88, 21, '−76%'],
  ],
  // thousands of views: month, 2025, 2026, change
  months: [['Янв', 53.3, 73.1, '+37%'], ['Фев', 42.7, 96.6, '+126%'], ['Мар', 20.5, 69.4, '+238%'], ['Апр', 20.9, 50.8, '+143%'], ['Май', 26.0, 89.1, '+243%'], ['Июн', 26.6, 41.4, '+56%'], ['Июл', 73.6, 52.6, '−29%'], ['Авг', 95.6, 101.5, '+6%'], ['Сен', 48.8, 100.9, '+107%'], ['Окт', 54.4, 98.2, '+80%'], ['Ноя', 34.5, 151.7, '+340%'], ['Дек', 36.7, 113.1, '+208%']],
  posts: [
    { tag: '№ 1 года', num: '2 320', unit: 'просмотров', text: ['Заявка', 'на переигровку', 'матча'], when: '5 ноября 2026' },
    { tag: '№ 2', num: '2 110', unit: 'просмотров', text: ['«Комо» впервые', 'в еврокубках'], when: '10 мая 2026' },
    { tag: '№ 3', num: '1 730', unit: 'просмотров', text: ['Фабрегас', 'про Артету'], when: '7 ноября 2026' },
    { tag: 'Больше всего реакций', num: '93', unit: 'реакции', text: ['Мойзе Кин', 'в «Комо»'], when: '27 августа 2026' },
    { tag: 'Рекорд 2025-го', num: '4 200', unit: 'просмотров', text: ['Розыгрыш', 'домашней формы'], when: '23 июля 2025' },
    { tag: 'В 12 раз больше', num: '931', unit: 'пост с 500+ просмотров', text: ['В 2025-м', 'таких было 76'], when: 'за весь год' },
  ],
  postsLine: 'Главные посты @FComo1907',
};
export const PLACES = ['Табло', 'Curva Ovest', 'Главная трибуна', 'Distinti', 'Curva Monumento', 'Газон', 'Год канала', 'Просмотры по месяцам', 'Лучшие посты', 'Подписчики'];
