// Every number shown in the tour. Newcastle United, calendar year 2026, official matches (Premier League, FA Cup, Carabao Cup, Champions League).
// Checked: all 51 results and 84 goals agree in two independent sets of match reports; the friendlies are left out. Bournemouth 3:3 in the FA Cup (7:6 on penalties) counts as a draw.
// Scorers: everybody who scored for the club in 2026. Anthony Gordon left for Barcelona on 1 July.
export const YEAR = {
  all: { played: 51, won: 20, drawn: 10, lost: 21, gf: 84, ga: 85 },
  season: { place: '9-o‘rin', points: '26 ochko', league: 'Premier League, 18-tur', when: '30-dekabr 2026: Newcastle — Nottingham Forest 2:2' },
  goalsLine: 'Barcha rasmiy o‘yinlar. O‘tkazib yuborilgan gollar: 85',
  wins: [ // Newcastle's goals first
    { crest: 'psv', name: 'PSV', score: '3:0', cup: 'Chempionlar ligasi', where: 'uyda, 21-yanvar' },
    { crest: 'qarabag', name: 'Qarabag', score: '6:1', cup: 'Chempionlar ligasi', where: 'safarda, 18-fevral' },
    { crest: 'chelsea', name: 'Chelsea', score: '1:0', cup: 'Premier League', where: 'safarda, 14-mart' },
    { crest: 'tottenham', name: 'Tottenham', score: '2:0', cup: 'Premier League', where: 'safarda, 29-avgust' },
    { crest: 'manutd', name: 'Man United', score: '2:1', cup: 'Premier League', where: 'uyda, 2-dekabr' },
    { crest: 'brentford', name: 'Brentford', score: '4:1', cup: 'Premier League', where: 'safarda, 19-dekabr' },
  ],
  winsLine: 'Yilning eng yorqin g‘alabalari',
  // big number, what it counts, detail
  heroes: [['20', 'g‘alaba', 'Howe bilan 11, Jaissle bilan 9'], ['1/8', 'Chempionlar ligasi', 'Pley-offda Qarabag 9:3 yengildi'], ['2', 'Man United ustidan g‘alaba', 'Martda 2:1, dekabrda 2:1']],
  scorers: [
    { card: 'barnes', name: 'Harvey Barnes', goals: 21 },
    { card: 'gordon', name: 'Anthony Gordon', goals: 10 },
    { card: 'osula', name: 'William Osula', goals: 7 },
    { card: 'elanga', name: 'Anthony Elanga', goals: 5 },
  ],
  scorersLine: ['Yil to‘purarlari', 'Barcha turnirlar, 2026-yil'],
};
// The channel itself: counted from its public page t.me/s/newcastleuzbekistan, Tashkent time, deleted posts not included.
export const CHANNEL = {
  name: '@newcastleuzbekistan', link: 't.me/newcastleuzbekistan', since: '2026-yil', subs: 190,
  rows: [ // name, value, note
    ['Postlar', 2448, 'kuniga 6,7 ta'],
    ['Ko‘rishlar', 367030, 'kuniga 1 ming'],
    ['Bitta postga ko‘rish', 150, 'o‘rtacha'],
    ['Reaksiyalar', 26306, 'kuniga 72 ta'],
    ['300+ ko‘rilgan postlar', 259, 'jami postning 11%'],
    ['Fotoli postlar', 1589, 'jami postning 65%'],
    ['Videolar', 194, 'oyiga 16 ta'],
  ],
  // month, thousands of views, posts
  months: [['Yan', 51.7, 351], ['Fev', 62.0, 372], ['Mart', 66.8, 314], ['Apr', 28.1, 154], ['May', 37.9, 291], ['Iyun', 15.5, 132], ['Iyul', 19.8, 149], ['Avg', 33.4, 283], ['Sen', 23.5, 174], ['Okt', 8.7, 62], ['Noy', 5.7, 41], ['Dek', 14.1, 125]],
  monthsLine: 'ming ko‘rish, pastda postlar soni',
  posts: [
    { tag: 'Eng ko‘p ko‘rilgan', num: '4 970', unit: 'ko‘rish', text: ['Chelsea o‘yini:', 'asosiy tarkib', 'e’lon qilindi'], when: '14-mart 2026' },
    { tag: '2-o‘rin', num: '4 870', unit: 'ko‘rish', text: ['Gregor Kobel', 'haqidagi', 'mish-mish'], when: '5-aprel 2026' },
    { tag: '3-o‘rin', num: '4 720', unit: 'ko‘rish', text: ['Mile Svilar', 'haqidagi', 'mish-mish'], when: '9-aprel 2026' },
    { tag: 'Eng ko‘p reaksiya', num: '41', unit: 'reaksiya', text: ['Kanalning', 'tug‘ilgan kuni:', '1 yoshda!'], when: '12-mart 2026' },
    { tag: 'Eng faol kun', num: '37', unit: 'ta post', text: ['West Ham', 'ustidan 3:1', 'g‘alaba kuni'], when: '17-may 2026' },
    { tag: 'Kanal ochilgan kun', num: '2025', unit: '12-mart, tunda', text: ['Birinchi post:', '«Bismillah»'], when: 'shundan beri 4 576 ta post' },
  ],
  postsLine: 'Kanalning eng yorqin postlari',
  thanks: 'Biz bilan bo‘lganingiz uchun rahmat, azizlar!',
};
export const PLACES = ['Tablo', 'Gallowgate End', 'Milburn Stand', 'Yorqin g‘alabalar', 'Yil voqealari', 'To‘purarlar', 'Kanal yili', 'Oylar bo‘yicha', 'Eng yorqin postlar', 'Obunachilar'];
export const WISH = 'Yangi yil muborak, azizlar!';
