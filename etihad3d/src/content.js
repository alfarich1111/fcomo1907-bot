// Every number shown in the tour. Manchester City, calendar year 2026, official matches (Premier League, FA Cup, Carabao Cup, Champions League, Community Shield).
// Checked: all 61 results and 128 goals agree in two independent sets of match reports; the pre-season friendlies are left out.
// Semenyo: the fifth goal against Bradford City (15 December) is counted as an own goal, as most match reports have it.
export const YEAR = {
  all: { played: 61, won: 35, drawn: 15, lost: 11, gf: 128, ga: 68, home: 21, away: 14 },
  season: { place: '2-o‘rin', points: '35 ochko', league: 'Premier League, 18-tur', name: '2026/27 mavsumi', when: '29-dekabr 2026: Everton — Manchester City 0:0' },
  goalsLine: 'Barcha rasmiy o‘yinlar. O‘tkazib yuborilgan gollar: 68',
  wins: [ // City's goals first
    { crest: 'exeter', name: 'Exeter City', score: '10:1', cup: 'FA Cup', where: 'uyda, 10-yanvar' },
    { crest: 'arsenal', name: 'Arsenal', score: '2:0', cup: 'Carabao Cup finali', where: 'Uembli, 22-mart' },
    { crest: 'liverpool', name: 'Liverpool', score: '4:0', cup: 'FA Cup, chorak final', where: 'uyda, 4-aprel' },
    { crest: 'chelsea', name: 'Chelsea', score: '1:0', cup: 'FA Cup finali', where: 'Uembli, 16-may' },
    { crest: 'manutd', name: 'Man United', score: '1:0', cup: 'Premier League', where: 'safarda, 13-sentabr' },
    { crest: 'liverpool', name: 'Liverpool', score: '3:0', cup: 'Premier League', where: 'safarda, 11-oktabr' },
  ],
  winsLine: 'Yilning eng yorqin g‘alabalari',
  // big number, what it counts, detail
  heroes: [['2', 'kubok', 'Carabao Cup va FA Cup'], ['35', 'g‘alaba', 'Guardiola bilan 20, Maresca bilan 15'], ['50', 'Husanov o‘yinlari', '42 tasida asosiy tarkibda']],
  scorers: [
    { card: 'haaland', name: 'Erling Haaland', goals: 35 },
    { card: 'cherki', name: 'Rayan Cherki', goals: 14 },
    { card: 'semenyo', name: 'Antoine Semenyo', goals: 13 },
    { card: 'oreilly', name: 'Nico O’Reilly', goals: 8 },
  ],
  scorersLine: ['Yil to‘purarlari', 'Barcha turnirlar, hozirgi tarkib'],
};
// The channel itself: counted from its public page t.me/s/Mancityuzinfo, deleted posts not included. Its first post is dated 1 January 2022, daily work began in September 2026.
export const CHANNEL = {
  name: '@Mancityuzinfo', link: 't.me/Mancityuzinfo', since: '2026-yil 1-sentabrdan buyon', subs: 1537,
  rows: [ // name, value, note
    ['Postlar', 1471, 'kuniga 12 ta'],
    ['Ko‘rishlar', 584803, 'kuniga 4,8 ming'],
    ['Bitta postga ko‘rish', 398, 'o‘rtacha'],
    ['Reaksiyalar', 36499, 'kuniga 299 ta'],
    ['500+ ko‘rilgan postlar', 624, 'jami postning 42%'],
    ['Fotoli postlar', 816, 'jami postning 55%'],
    ['Videolar', 215, 'oyiga 54 ta'],
  ],
  // month, thousands of views, posts
  months: [['Sentabr', 53.1, 330], ['Oktabr', 65.3, 325], ['Noyabr', 190.8, 309], ['Dekabr', 275.6, 507]],
  monthsLine: 'ming ko‘rish, pastda postlar soni',
  posts: [
    { tag: 'Eng ko‘p ko‘rilgan', num: '1 200', unit: 'ko‘rish', text: ['Arsenal o‘yini:', 'hakamlar', 'haqida video'], when: '30-noyabr 2026' },
    { tag: '2-o‘rin', num: '1 170', unit: 'ko‘rish', text: ['Elliot Anderson', 'Arsenal o‘yini', 'haqida'], when: '30-noyabr 2026' },
    { tag: '2-o‘rin', num: '1 170', unit: 'ko‘rish', text: ['Grealish va', 'Anderson:', 'nega penalti yo‘q?'], when: '30-noyabr 2026' },
    { tag: 'Eng ko‘p reaksiya', num: '155', unit: 'reaksiya', text: ['Kanal', '7-darajaga', 'ko‘tarildi'], when: '11-noyabr 2026' },
    { tag: 'Eng faol kun', num: '48', unit: 'ta post', text: ['Arsenal bilan', 'o‘yin kuni'], when: '29-noyabr 2026' },
    { tag: 'Birinchi post', num: '5 yosh', unit: '1-yanvar 2022, 00:00', text: ['Kanal bugun', 'yarim tunda', '5 yoshga to‘ladi'], when: 'tug‘ilgan kuning bilan!' },
  ],
  postsLine: 'Kanalning eng yorqin postlari',
  thanks: 'Biz bilan bo‘lganingiz uchun rahmat, shaharliklar!',
};
export const PLACES = ['Tablo', 'South Stand', 'Colin Bell Stand', 'Yorqin g‘alabalar', 'Kuboklar va Husanov', 'To‘purarlar', 'Kanal yili', 'Oylar bo‘yicha', 'Eng yorqin postlar', 'Obunachilar'];
export const WISH = 'Yangi yil muborak, shaharliklar!';
