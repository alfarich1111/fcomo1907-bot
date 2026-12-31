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
export const PLACES = ['Табло', 'Curva Ovest', 'Главная трибуна', 'Distinti', 'Curva Monumento', 'Газон'];
