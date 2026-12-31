// Every number shown in the tour. Chelsea, calendar year 2026, official matches (Premier League, FA Cup, Carabao Cup, Champions League).
// Checked: all 52 matches and 101 goals agree in two independent sets of match reports; the pre-season friendlies are left out.
export const YEAR = {
  all: { played: 52, won: 24, drawn: 7, lost: 21, gf: 101, ga: 83, home: 13, away: 11 },
  season: { place: '7-o‘rin', points: '29 ochko', league: 'Premier League, 18-tur', name: '2026/27 mavsumi', when: '30-dekabr 2026: Ipswich Town — Chelsea 0:4' },
  goalsLine: 'Barcha rasmiy o‘yinlar. O‘tkazib yuborilgan gollar: 83',
  wins: [ // Chelsea's goals first
    { crest: 'napoli', name: 'Napoli', score: '3:2', cup: 'Chempionlar ligasi', where: 'safarda, 28-yanvar' },
    { crest: 'villa', name: 'Aston Villa', score: '4:1', cup: 'Premier League', where: 'safarda, 4-mart' },
    { crest: 'portvale', name: 'Port Vale', score: '7:0', cup: 'FA Cup, chorak final', where: 'uyda, 4-aprel' },
    { crest: 'leeds', name: 'Leeds United', score: '6:3', cup: 'Carabao Cup', where: 'uyda, 9-sentabr' },
    { crest: 'manutd', name: 'Man United', score: '2:0', cup: 'Premier League', where: 'uyda, 31-oktabr' },
    { crest: 'liverpool', name: 'Liverpool', score: '3:0', cup: 'Premier League', where: 'uyda, 5-dekabr' },
  ],
  winsLine: 'Yilning eng yorqin g‘alabalari',
  // official matches since Xabi Alonso took over
  coach: [['21', 'rasmiy o‘yin', 'Xabi Alonso davrida'], ['11', 'g‘alaba', '3 durang, 7 mag‘lubiyat'], ['46', 'gol', 'har o‘yinda o‘rtacha 2,2 ta']],
  scorers: [
    { card: 'pedro', name: 'João Pedro', goals: 22 },
    { card: 'palmer', name: 'Cole Palmer', goals: 13 },
    { card: 'rogers', name: 'Morgan Rogers', goals: 8 },
    { card: 'neto', name: 'Pedro Neto', goals: 8 },
  ],
  scorersLine: ['Yil to‘purarlari', 'Barcha turnirlar, hozirgi tarkib'],
};
// The channel itself: counted from its public page t.me/s/CHELSI_CHELSEAUZ_CFCUZ, deleted posts not included. Its posts start on 10 June 2026.
export const CHANNEL = {
  name: 'CHELSEA UZ', link: 't.me/CHELSI_CHELSEAUZ_CFCUZ', since: '2026-yil 10-iyundan buyon', subs: 2244,
  rows: [ // name, value, note
    ['Postlar', 3522, 'kuniga 17 ta'],
    ['Ko‘rishlar', 2090669, 'kuniga 10,2 ming'],
    ['Bitta postga ko‘rish', 594, 'o‘rtacha'],
    ['Reaksiyalar', 43904, 'kuniga 214 ta'],
    ['500+ ko‘rilgan postlar', 2947, 'jami postning 84%'],
    ['Fotoli postlar', 2958, 'jami postning 84%'],
    ['Videolar', 88, 'oyiga 13 ta'],
  ],
  // month, thousands of views, posts
  months: [['Iyun', 266.8, 406], ['Iyul', 387.3, 651], ['Avgust', 413.9, 693], ['Sentabr', 303.4, 442], ['Oktabr', 253.6, 421], ['Noyabr', 212.6, 394], ['Dekabr', 253.1, 515]],
  monthsLine: 'ming ko‘rish, pastda postlar soni',
  posts: [
    { tag: 'Eng ko‘p ko‘rilgan', num: '2 580', unit: 'ko‘rish', text: ['FA’ning', 'Manchester City', 'bayonoti'], when: '2-oktabr 2026' },
    { tag: '2-o‘rin', num: '2 490', unit: 'ko‘rish', text: ['Eng yaxshi', 'hujum uchliklari'], when: '11-oktabr 2026' },
    { tag: '3-o‘rin', num: '2 400', unit: 'ko‘rish', text: ['Jorgensen:', 'sentabr oyining', 'eng yaxshisi'], when: '6-oktabr 2026' },
    { tag: 'Eng ko‘p reaksiya', num: '116', unit: 'reaksiya', text: ['Penaltini', 'kim tepadi?'], when: '21-avgust 2026' },
    { tag: 'Eng faol kun', num: '69', unit: 'ta post', text: ['Transfer oynasi', 'yopilgan kun'], when: '1-sentabr 2026' },
    { tag: 'Birinchi salom', num: '1 440', unit: 'ko‘rish', text: ['«Assalomu alaykum,', 'aziz Chelsea', 'muxlislari!»'], when: '10-iyun 2026' },
  ],
  postsLine: 'Kanalning eng yorqin postlari',
  thanks: 'Biz bilan bo‘lganingiz uchun rahmat, ko‘klar!',
};
export const PLACES = ['Tablo', 'Shed End', 'West Stand', 'Yorqin g‘alabalar', 'Xabi Alonso davri', 'To‘purarlar', 'Kanal yili', 'Oylar bo‘yicha', 'Eng yorqin postlar', 'Obunachilar'];
export const WISH = 'Yangi yil muborak, ko‘klar!';
