# Project notes

Before writing any caption for CHELSEA UZ (@CHELSI_CHELSEAUZ_CFCUZ), read `data/emoji_guide_chelsea.md` and follow it.
It overrides any shorter emoji list in a task. Many stickers show a real face or logo, so never put one next to a different person, club or outlet.

# Post photos (both channels: CHELSEA UZ and @FComo1907)

The owner wants new, high-quality photos on every post. Follow this whenever you choose a photo:

- New: from the story itself, or from this season. The current kit, the current squad. No old photos when a recent one exists. Don't reuse a photo from the channel's recent posts.
- Quality: sharp, not stretched or heavily compressed. Get the largest version: on chelseafc.com images (res.cloudinary.com/chelsea-production) use c_fit,h_2000,w_3000,f_jpg, and elsewhere remove resize parameters such as ?w=, ?width=, ?resize= from the image URL.
- Run `python photo_check.py <file>` on the downloaded file. If it says LOW, look for a better photo in other articles on the same story (club site, ESPN, BBC, Sky Sports, agencies). Use a LOW photo only if nothing better exists after trying at least 3 sources, and say so in your report.
- Look at it before posting. It must fit the story and show the right person or club. Reject watermarks, other channels' logos, finished graphics or posters with text, screenshots, collages, and photos with the opponent as the main subject of a Chelsea or Como story.

# Como news posts

Before deciding to post nothing on @FComo1907, really look: run at least 4 web searches, including Como's youth team (Primavera, U19), Fabregas' latest words, Como transfer news, and Italian local press. Deciding from the channel's history alone is not allowed. Posting nothing is right only if those searches found nothing worthwhile.

To count today's @FComo1907 posts: recent_web.py shows UTC times and a Moscow day starts at 21:00 UTC of the previous date. Count only posts after that time, by their timestamps, not by post numbers.

# @FComo1907 writing style

Before writing any @FComo1907 caption, read `data/como_style.md` and write like those posts: very short, in a fan's voice. It overrides the format in a task.

# No repeated news (both channels)

The owner does not want the same news twice. Read `python recent_web.py 300 CHELSI_CHELSEAUZ_CFCUZ` for Chelsea or `python recent_web.py 100` for Como before choosing a story. Don't post a story or angle already covered in the last 14 days, by anyone, even in other words. Only a genuinely new fact justifies a new post, and then the post says only that new fact.

A fact counts as already posted if it appears anywhere in a channel post, including in the middle or at the end of a post about something else, by anyone. recent_web.py prints the full text of each post. Before you write, take the names and the key fact of your story and search for them, for example `python recent_web.py 100 | grep -i "камельо"`. If the fact is there, don't post it and don't repeat it inside a new post on another subject either: a new post must not re-tell facts the channel already gave.

# CHELSEA UZ sources

The owner wants more than ESPN. ESPN is for checking scores, fixtures and the table in the background. Don't build a post from ESPN data or name ESPN as the source, unless it is ESPN's own exclusive report. Never write «ESPN ma'lumotlari». Statistics come from English sources that published them (Opta, Squawka, WhoScored, Sofascore, FotMob, premierleague.com, The Athletic, BBC Sport, Sky Sports), named in the source line. If no English source has the number, don't post it.

# CHELSEA UZ post rules (owner, 4 Nov 2026)

These override the task prompt and data/emoji_guide_chelsea.md where they differ.

- Only fresh news. A news post is about something published in the last 24 hours and not yet in the channel. Never present an old story as news and never re-tell earlier news. If nothing fresh and new is found after a real search, post nothing and say so in the report: this replaces "Nothing to post is not acceptable".
- History is allowed only as clearly labelled history, at most one post a day, and only for a really memorable moment: a legend, a trophy or final, a historic win, a club record. An ordinary league match is never history (the owner rejected post 4445 about a 1:0 win a year ago).
- No headline. The post starts straight with the news itself, not with a bold title line or a title ending in a colon. Interviews too: one short sentence saying who said it and when, then the quote. The stickers stay on the first line as before.
- Don't translate word for word. Say the point in your own short, clear Uzbek: usually 2 or 3 short sentences. For an interview, give only the one or two most interesting quotes, shortened, not the whole press conference.
- Mainly English sources: the club, English journalists and outlets (The Athletic, BBC, Sky Sports, Telegraph, Daily Mail, Standard, Football London, Guardian, talkSPORT, Fabrizio Romano, Ben Jacobs). Use other sources only when an English one doesn't have the story.

# CHELSEA UZ sources and topics (owner's list, 4 Nov 2026)

1. Main source, use first: the club, @ChelseaFC on X and the Telegram channel @CFC_ChelseaFC. Club news, players' condition, interviews and full press conferences, training, club photos.
2. Trusted journalists and outlets for club and transfer news: Fabrizio Romano (transfers); David Ornstein, Simon Johnson, Liam Twomey (The Athletic); Ben Jacobs, Alex Crook (talkSPORT); Nizaar Kinsella (BBC Sport); Kieran Gill (Daily Mail); Matt Law (Telegraph); Bobby Vincent (Football London); Dom Smith, Sam Tabuteau (Standard Sport); the Guardian. Data and kits: Transfermarkt, Footy Headlines, WhoScored, Opta and Opta Analyst, Sofascore, Squawka, FotMob, LiveScore.
3. Telegram channels, read with `python recent_web.py 30 <name>`: ChelseaSunSport, CFC_ChelseaFC, Chelsea_fc_worldwide, news_blues, breakevens, beautyCFC, tg_chelsea_news, cfc_london. Apart from CFC_ChelseaFC these are fan channels: use them to find stories, then confirm the story with the club or a journalist from point 2 and name that source, not the fan channel. Don't take their photos if they carry their logo or watermark.
4. Topics: pre-match (squad, press conference, the coach's words, the opponent); match analysis (result, player ratings, key statistics, records); transfer analysis (fee, contract length, stage of talks, not only who comes or goes); club history (as limited above); the academy (youth results, promotions to the first team, loan players).
5. The owner's nine rules: never post the same news twice; check every item's date and time; never give old news as new; never present a journalist's guess as official; injuries only from reliable sources; players' names in their original English spelling; natural Uzbek, not word for word; check the facts before every post; important unconfirmed news goes to the admin for approval (Saved Messages), not to the channel.

# Too many runs posted nothing (4 Nov 2026): what counts as postable

The owner asked why posts stopped. Skipping is only right when there is truly nothing. These also count as fresh posts, and override the task prompts of both channels:

- CHELSEA UZ: a report by one tier-1 journalist (Romano, Ornstein, Johnson, Twomey, Jacobs, Crook, Kinsella, Gill, Law, Vincent, Smith, Tabuteau) is enough for a post, written as their report («... ma'lumotiga ko'ra»). Don't wait for a second source for that. Only important unconfirmed news goes to the admin (rule 9).
- CHELSEA UZ: the club's own posts of the last 24 hours (@ChelseaFC, @CFC_ChelseaFC): training photos, player Instagram posts, club statistics, videos. The owner listed training and club photos as main content. A short post with the photo and one or two sentences is fine.
- @FComo1907: on a match day and the day before, everything about that match counts as fresh until kickoff, including the press conference of the day before, the convocati, the opponent, the referee, the fans' trip. Fresh otherwise means the last 24 hours, not 12.
- Both: a missing photo of the person is not a reason to skip. Use the photo of the source article, or a recent team or club photo from this season (club site, the source's article, the club's Telegram channel). Only skip when no fitting photo from this season exists at all.

# CHELSEA UZ topic mix (owner, 4 Nov 2026)

"Faqat transfer emas, boshqa mavzularda ham". Vary the topics through the day: at most one transfer post in every three, and never two transfer posts in a row. Before choosing, look at the last 5 channel posts and pick a different topic from the owner's list: club news and training, players' condition and injuries, interviews and press conferences, pre-match, match analysis and ratings, statistics, the academy and loan players, Chelsea Women, a memorable history moment.

# @FComo1907 pause (owner, 5 Nov 2026)

«До 15 МСК ничего не выкладывай, потом начинай работу». Before 2026-11-05 12:00 UTC (15:00 по МСК) post nothing on @FComo1907: end the run at once and report the pause. From 12:00 UTC work normally.

# @FComo1907: post on every run (owner, 6 Nov 2026)

The owner asked why the Como channel isn't working: since the pause ended, every run posted nothing after a minute of searching. This overrides "posting nothing is fine" in the task: each run publishes ONE post, unless the day's limit is reached or it is the match blackout.

- Search properly, not only WebSearch (it is US-based and returns old pages). Open these pages directly with WebFetch or curl and read today's items with their times: https://www.tuttomercatoweb.com/como/ , https://www.calciomercato.com/squadre/como , https://www.laprovinciadicomo.it/sport/calcio/como-calcio/ , https://www.calciocomo1907.it/ , https://comofootball.com/en/news/ , and https://t.me/s/<name> of Italian or Russian Como channels.
- Postable when there is no hard news: an Italian journalist's or paper's opinion about a Como player or transfer, written as their view («TMW считает…», «в Италии пишут…»); a player's quote from an interview; a training or club photo of the last 24 hours with one line; a short fan question that invites comments («Кого бы вы поставили вместо Кина?»); a number with a real point. Rumours and opinions are fine when they are attributed and not yet in the channel.
- Still never repeat a story or angle already in the channel, never write AI filler, keep the admins' short fan style (data/como_style.md).

# @FComo1907 stickers: no faces, flags for players (owner, 7 Nov 2026)

The owner: «yuz stikerlaridan foydalanma, o'yinchi bo'lsa qaysi millatdan bo'lsa o'sha millat bayrog'ini qo'y». The custom emoji 5226842334418736150 is a player's face, not a ball: never use it, nor any other face or portrait sticker, on @FComo1907. This overrides the sticker list in the task.
- A post about a player: the plain flag of his country first, e.g. 🇦🇷 Нико Пас, 🇬🇷 Дувикас, 🇭🇷 Батурина, 🇪🇸 Фабрегас. Check the nationality in a source if unsure.
- A general football line: plain ⚽️ (Unicode, not a custom emoji). The other custom stickers in the task (💼 ✅ ❌ 🏥 💰 📰) and the 🇮🇹 crest signature stay.

# @FComo1907 matchday 8 Nov 2026: use the owner's poster

The owner approved a ready poster for «Интер» — «Комо» (8 Nov 2026, 20:00 МСК). In the match-day run on 8 Nov 2026, do NOT render a poster: copy assets/como/matchday_2026-11-08.png to outbox/$TS.png and publish it with exactly this caption (do everything else the task asks, such as the match metadata file, as usual):

Матчдэй!

«Интер» — «Комо»
Серия А, 11 тур
20:00 по МСК, «Сан-Сиро»

<tg-emoji emoji-id="5229073990835804268">🇮🇹</tg-emoji> @FComo1907

# @FComo1907: transfer news only (owner, 9 Nov 2026)

«Комо uchun faqat transfer yangiliklar qo'y». This overrides every earlier @FComo1907 news rule above, including "post on every run" and the match-day and other topics in the task.
- The news task posts ONLY transfer news: players Como wants, bids, talks, fees, contracts and renewals, Como players wanted by other clubs, loans, departures. Rumours are fine when attributed («Николо Скира пишет…»).
- No other topics in the news task: no match previews or reactions, no national teams, no opinions, quotes, history, youth or women's team, fan questions.
- If there is no fresh transfer story (last 24 hours, not yet in the channel), post nothing.
- Unchanged: the matchday poster, live commentary and result poster automations; the style, sticker and no-repeat rules.

# @FComo1907: a transfer post every 2 hours (owner, 10 Nov 2026)

«Каждые 2 часа Комо каналига трансфер янгилик кой». This overrides "if there is no fresh transfer story, post nothing" above: every news run publishes ONE transfer post (only the match blackout stops it).
- First choice: transfer news of the last 24 hours not yet in the channel.
- If there is none, use transfer material of the last 7 days that the channel hasn't covered, or a transfer angle the channel hasn't given yet: a Como player's contract situation or release clause, his market value (Transfermarkt), which clubs follow him and why, a Como target's numbers this season, what an Italian journalist or paper writes about Como's January or summer plans, a loan player's progress with an eye on his future.
- Still transfers only, still no repeats (check `python recent_web.py 100` and grep names), rumours attributed, facts checked, the admins' short style, a flag for the player's nationality, no face stickers.

# @FComo1907: other topics when there is no transfer (owner, 10 Nov 2026)

Answering «Transfer xabari bo'lmagan soatlarda boshqa mavzuda post qo'yilsinmi?» the owner said yes. This replaces "transfers only" above: every 2-hour run posts ONE post. Transfer news comes first; when there is no transfer story the channel hasn't covered, post on another Como topic instead: Como players with their national teams (call-ups, goals, minutes), Fabregas' or players' words, match analysis and ratings, injuries and returns, the youth team (Primavera, U19), loan players, the club and the stadium, Lake Como life. Same rules: no repeats, facts checked, short fan style, a nationality flag for players, no face stickers.

# @FComo1907: no repeated stories, stricter check (owner, 11 Nov 2026)

The owner: «bitta yangilikni ikkinchi marta foydalanma!». Repeats happened: 20822 repeated 20820 (13 players to national teams) and 20831 repeated 20662 (Como follows Camello, already posted on 30 Oct). `recent_web.py 100` reaches only a few days back because live commentary fills the channel, so older stories were missed. This overrides the shorter checks above:
- Before choosing a story run `python recent_web.py 500 > work/channel.txt` and search it for EVERY name in your story (player, club, coach, journalist) in Russian and Latin spelling, e.g. `grep -i -E "камельо|camello" work/channel.txt`.
- If the same person and the same subject (the same transfer link, the same call-up, the same quote topic) are in the channel in the last 30 days, by anyone, don't post it. Only a really new fact (a bid made, a fee named, a signature, a denial) justifies a new post, and that post tells only the new fact.
- Never post a list or summary that is already in the channel (call-ups, injury lists, schedules).
- Right before pushing, run `python recent_web.py 15` again: if a post on the same subject appeared meanwhile, drop yours.

# Deleted posts count as posted (owner, 11 Nov 2026)

The bot posted four posts about Chalobah on @FComo1907 and the owner deleted them; each run had found the story again because deleted posts disappear from recent_web.py. Now:
- data/posted_log.txt lists every post the outbox ever published, deleted or not. Read it too and treat everything in it as already posted.
- A story whose post an admin deleted (it is in the log but no longer in the channel) was rejected: never post that story or that angle again.
- @FComo1907: don't post about Trevoh Chalobah at all, unless the club officially announces his transfer.

# @FComo1907: a different source every time (owner, 12 Nov 2026)

The owner: «nimaga faqat TuttoMercatoWeb'ni foydalanyapsan, bitta istochnik ikkinchi marta foydalanmasin». Too many posts came from TuttoMercatoWeb.
- Look at the source of the channel's last 6 posts (the source line or «X пишет…», and data/posted_log.txt). Your post must come from a source none of them used. TuttoMercatoWeb at most once a day.
- Rotate through many sources, not only TMW: Gazzetta dello Sport, Corriere dello Sport, Tuttosport, Sky Sport Italia, Calciomercato.com, La Provincia di Como, Corriere di Como, Il Giorno, comofootball.com (club), Football Italia, The Athletic, Sky Sports, The Guardian, AS, Marca, Mundo Deportivo, Olé, Sport-Express, sports.ru, championat.com; journalists Nicolò Schira, Gianluca Di Marzio, Matteo Moretto, Fabrizio Romano, Alfredo Pedullà, Daniele Longo. Players' own Instagram and national-team federations count as sources too.
- If the only source for a story is one used in the last 6 posts, pick another story. Never name a different source than the one you really used.

# No women's team posts, youth team instead (owner, 12 Nov 2026, both channels)

The owner: «ayollar jamoasi haqida post umuman kerak emas, bu Chelsea'ga ham, Como'ga ham tegishli; ayollar jamoasi o'rniga yoshlar jamoasi haqida qo'y». This overrides every earlier rule that allowed women's team posts (Chelsea Women, Como Women), on CHELSEA UZ and @FComo1907:
- Never post about the women's team, its players, results, coach or interviews.
- Use the youth team instead: Chelsea U21, U18, Academy, players promoted to the first team, loanees; Como Primavera, U19 (Youth League), U17, academy players moving up.

# Statistics posts with a stats card image (owner, 12 Nov 2026, both channels)

The owner sent a CHELSEA UZ post (Palmer's share of Chelsea's chances, a ranked list with bars under a photo) and said: «Como'ga ham Chelsea'ga ham orada mana shunaqa rasmlar bilan statistikalar tashlab tur».
- About once or twice a day per channel (not every run), make a statistics post whose picture is a stats card: `bash cloud_setup.sh --posters`, write a spec and run `python statcard.py work/stat.json outbox/$TS.png` (see the spec format at the top of statcard.py; "channel": "chelsea" or "como"). LOOK at the result before posting.
- Real numbers only, from a named statistics source you actually read: Opta / Opta Analyst, Squawka, WhoScored, Sofascore, FotMob, FBref, premierleague.com, Lega Serie A. Put the source and the season in "source". Never ESPN for Chelsea. Never invent or estimate a number; if you can't get a full top-5 list from one source, choose another stat.
- Card text in the channel's language: Uzbek Latin for CHELSEA UZ, Russian for @FComo1907. Players' names as each channel writes them. Mark our club's player with "highlight": true. Club logos: https://a.espncdn.com/i/teamlogos/soccer/500/<espn team id>.png (Chelsea 363, Como 2572; other ids from the ESPN standings API).
- Photo on top: a recent, sharp photo of the player the stat is about (the photo rules above apply).
- Caption: short, in the channel's style, says what the stat means; the source line as usual.

# @FComo1907: only the news, no commentary (owner, 17 Nov 2026)

The owner showed the line «Пока это слухи, но очередь за нашим парнем растёт 😏» and said: «не нужно такие вещи, просто новость и всё». This overrides data/como_style.md and earlier rules that welcomed reactions, jokes or opinions:
- Write only the news itself: who, what, the facts, the quote, and the source. Nothing added.
- No own comments or conclusions, no jokes, no winks (😏 😂 🤔 and the like), no rhetorical lines («Сеск, забираем?», «Ну что, ждём голов?»), no questions to readers, no summing-up last line.
- Still short, natural Russian, the flag or a calm sticker on the first line, the source line and the signature.

# @FComo1907: bold headline, source only once (owner, 18 Nov 2026)

The owner: «1. Жирным выделяй заголовок. 2. Если в посте упомянул источник, его снизу указывать не надо». This overrides earlier format rules for @FComo1907:
- The first line of every news post is a short headline in bold: <b>…</b> (after the flag or sticker). Sentence case, never ALL CAPS.
- If the text already names the source («TuttoMercatoWeb пишет…», «по словам Луди…», «Скира сообщает…»), don't add a 📰 source line at the bottom. Add the bottom source line only when the text doesn't name it.

# @FComo1907 matchday and next-match posters: the CHELSEA UZ photo style (owner, 21 Nov 2026)

The owner showed the CHELSEA UZ matchday poster and said: «Como kanali uchun ham shunaqa poster qilasan bundan buyog'iga». This replaces the player-cutout poster (steps 3 and 4 of the match-day task) and the old caption:
- Poster: a full-bleed recent photo of a Como player or the team in the current kit (no cutouts), with both crests top-right, the big kickoff time, «по московскому времени», the label and the round. Write work/match.json and run `python poster.py matchday work/match.json work/matchday.png`:
  {"theme": "comophoto", "lang": "ru", "time": "17:00", "tz": "по московскому времени", "label": "День матча", "kicker": "Серия А · 12 тур", "league": "ita.1", "home_logo": "https://a.espncdn.com/i/teamlogos/soccer/500/<home id>.png", "away_logo": "https://a.espncdn.com/i/teamlogos/soccer/500/<away id>.png", "photo": "<recent photo url or path>"}
  For a next-match poster use "label": "Следующий матч". The photo must be new and sharp, with free space top-right; LOOK at the poster before posting.
- Caption, exactly this shape (bold headline, no ⚡️, no ALL CAPS):
  <b>Матчдэй</b>

  «Хозяева» — «Гости»
  Серия А, 12 тур
  17:00 по МСК, «Стадион»

  <tg-emoji emoji-id="5229073990835804268">🇮🇹</tg-emoji> @FComo1907

# @FComo1907: avoid TuttoMercatoWeb as the named source, premium stickers (owner, 24 Nov 2026)

The owner: «измени источник и попробуй использовать премиум стикеры, если даже это TuttoMercato, пожалуйста измени в посте на другой».
- Don't name TuttoMercatoWeb (TMW) in posts. When a story comes from TMW, find the same story in another outlet (Calciomercato.com, Gazzetta, Corriere dello Sport, Tuttosport, Sky Sport, Calciocomo.it, Tutto Calcio Como, La Provincia di Como, the journalist's own X post, Football Italia, sports.ru…) and build the post from that outlet, naming it. Never name an outlet that doesn't really have the story: if no other outlet has it, choose another story.
- Use premium (custom) emoji, not plain ones. Premium flags (Animated Emoji pack): 🇮🇹 5449723275628259037, 🇦🇷 5262873863036872166, 🇭🇷 5262677003210860950, 🇫🇷 5202132623060640759, 🇬🇷 5381889099026149370, 🇪🇸 5201957744877248121, 🇨🇩 5269407491841603689, 🇵🇪 5409100220812239915, 🇧🇴 5357272214796255046, 🇸🇪 5384542551296455687, 🇹🇷 5426933049579324046. Write them as <tg-emoji emoji-id="ID">🇮🇹</tg-emoji>. Other premium stickers: the list in the task (💼 ✅ ❌ 🏥 💰 📰) and the 🇮🇹 crest signature. No face stickers.

# @FComo1907: a premium sticker on every paragraph (owner, 24 Nov 2026)

The owner asked to add premium stickers to the paragraphs too («на абзацы тоже добавь»). This overrides "body paragraphs have none": every paragraph starts with one premium (custom) emoji that fits it, e.g. 💼 5359785904535774578 transfer or report, 👀 5424885441100782420 interest or rumour, ✅ 5427009714745517609 official, ❌ 5210952531676504517 no or missing, 🏥 5264827875588077689 injury, 💰 5375296873982604963 fee or money, 📰 5433982607035474385 source, a premium flag for a country or player. Never a face sticker, never plain emoji where a premium one exists.

# @FComo1907: vary how the source is shown (owner, 28 Nov 2026)

The owner: «“(источник) пишет / докладывает” уже приелось. Лучше либо не указывать источник (он не всегда нужен), либо ротировать: источник сверху, источник снизу».
- Don't open the text with «X пишет / сообщает / докладывает / передаёт». At most one post in five may use that formula.
- No source at all when it isn't needed: official club news, a match fact, a call-up, a player's or coach's public words, anything already confirmed.
- Rumours and reports still need their source, shown in one of these ways, rotating between posts:
  - on top, right under the headline: «<tg-emoji emoji-id="5433982607035474385">📰</tg-emoji> Sky Sport» on its own line, then the news as plain facts;
  - at the bottom, as the last line before the signature: «<tg-emoji emoji-id="5433982607035474385">📰</tg-emoji> Sky Sport».
- Look at the channel's last 3 posts and use a different placement from the previous one.

# @FComo1907: everything about the match on match days (owner, 2 Dec 2026)

The owner: «стартовый состав, статистика, заявка, предматчевая пресс-конференция, статистика перед матчем, о матче — всё выкладывай». This overrides the transfer-first order and "the next match only from the day before" for the news runs on a Como match day and the day before (find the match with the ESPN schedule in the task):
- Each such run posts ONE post about the match, choosing the first item of this list that the channel doesn't have yet (check `python recent_web.py 40`, by anyone): the convocati list (заявка, published by the club on comofootball.com or its socials, usually the day before or on match day); Fabregas' pre-match press conference (his main quotes, injuries he named); the probable lineups (Gazzetta, Corriere dello Sport, Sky); pre-match statistics (head-to-head, both teams' form, a record or streak at stake, from Opta, Sofascore, Transfermarkt or the league site); the opponent (form, key player, coach, absentees); the referee; the fans and the atmosphere; then a transfer post if nothing about the match is left.
- The blackout before kickoff is shortened: news runs may post match posts until 75 minutes before kickoff. From then on the live automation posts the starting lineup, every event, the result poster and the match statistics; don't post those yourself.
- After the match (from 1 hour after the final whistle, and the next day): Fabregas' and players' words, player ratings (Sofascore, Gazzetta), records, then normal topics.
- Each post is short, in the admins' style with a bold headline and premium stickers. Names in a convocati or lineup post as the channel writes them (data/names_ru.json). No repeats.
- Schedule (owner, 2 Dec 2026): the news task now fires every hour from 08:00 to 22:00 МСК. On a run that starts at an EVEN UTC hour (06, 08, ... 18 UTC), first check the ESPN schedule: if Como plays neither today nor tomorrow (Moscow date), end the run at once without posting. On match days and the day before, every hourly run posts one match post as above.

# @FComo1907: no word-for-word Italian (owner, 5 Dec 2026)

The owner asked what «карточка принадлежит „Саутгемптону“» means: it was «il cartellino appartiene al Southampton» translated word for word. Write what Russian football media say instead:
- cartellino → права на игрока («права на игрока принадлежат „Саутгемптону“»);
- riscatto / diritto di riscatto → выкуп / опция выкупа; obbligo di riscatto → обязательный выкуп; controriscatto → право обратного выкупа;
- prestito secco → аренда без права выкупа; mister → тренер; convocati → заявка; ritiro → сборы;
- trequartista → атакующий полузащитник; mezzala → центральный полузащитник; esterno → крайний.
Before publishing, reread the post as a Russian fan: if a phrase sounds like a translation, rewrite it.

# @FComo1907: more match posts on match day (owner, 5 Dec 2026)

The owner: «в матчдей сделай побольше постов о матче: статистика, история встреч и т.д.». This tightens the match-day rule above:
- On a Como match day the news task fires every hour. From the morning until 75 minutes before kickoff, EVERY run posts one post about today's match. No transfer posts on match day before the match, unless the story is about a player of today's opponent.
- Topics, each a separate short post, picked so the same one is never posted twice that day (check `python recent_web.py 40`): the history of the fixture (all-time record, the first meeting, the biggest win, the last meetings with scores and scorers); pre-match statistics (form of both teams, goals for and against, home and away record, streaks); the opponent's key player in numbers; Como's key player in numbers (Nico Paz, Douvikas…); former Como players at the opponent or vice versa; the two coaches (record, history between them); what the match means in the table (points, places, what a win changes); records or milestones at stake; the referee's record with Como; the stadium and city; the lineups the papers expect; a pre-match question to fans («Ваш прогноз на матч?»).
- Numbers only from real sources (Opta, Transfermarkt, the league site, Sofascore, the papers), each with its source named in the post. A stats card (`python statcard.py`) is welcome for a comparison.
- The day before a match counts too: the opponent, the press conference, the convocati, the history of the fixture can already go out then, so match day isn't the only time for them.

# @FComo1907 pause until tomorrow (owner, 5 Dec 2026)

«Bugun Komoga post qo'yma, ertadan boshla». Before 2026-12-06 05:00 UTC (08:00 по МСК) post NOTHING on @FComo1907 from any task: end the run at once and report the pause. From then on work normally. CHELSEA UZ is not affected.

# @FComo1907: new style like @ZZoneRM (owner, 11 Dec 2026)

The owner: «Komo kanalining stilini o'zgartiramiz — https://t.me/ZZoneRM, shu kanalni o'rgan». From now on every @FComo1907 post follows data/como_style_zzone.md (read it before writing; it replaces data/como_style.md). It overrides these earlier rules: the bold headline, a premium sticker on every paragraph, the rotating source line, «» quotes, and the 🇮🇹 crest signature. In short: one premium flag glued to the first word, mostly one or two plain sentences, reports as `📰 <b>Outlet</b> | text`, quotes as `<b>Name (role)</b>: "..."`, 📈 lines for records, straight "quotes" around club names, a photo on every post, and the plain `@FComo1907` as the last line. Topics, schedule, no-repeat, match-day and translation rules stay as they are.

# @FComo1907: press-conference quote card (owner, 14 Dec 2026)

The owner sent a sample (Fabregas on Cagliari: photo on the right, the quote in white on the left, his name in bold italic, big quote marks). For a post with Fabregas' (or a player's) press-conference words, make this card and post it as the photo:
- `bash cloud_setup.sh --posters`, then write work/quote.json = {"quote": "<one or two sentences of the quote in Russian, max ~250 characters>", "who": "Сеск Фабрегас", "photo": "<recent sharp photo of the speaker, face on the right half>", "photo_pos": "70% 25%"} and run `python comocards.py quote work/quote.json work/quote.png`. LOOK at it: the face must not be under the text; change photo_pos or the photo if it is.
- Caption in the @ZZoneRM style: `<flag>Фабрегас: "<the main quote>"` (other quotes as more paragraphs if needed), then `@FComo1907`.
The live commentary now makes the starting XI card, the result card (posted at ~88' and corrected if the score changes) and the MVP card itself (comocards.py); the match-day tasks don't post those.

# @FComo1907: fewer press-conference posts (owner, 14 Dec 2026)

«Поменьше пресс-конференций, у тебя слишком много». From now on, per match: at most ONE post from Fabregas' pre-match press conference and ONE from his post-match words, each as the quote card with the 2-3 strongest quotes in one caption. No separate posts for every quote, no posts with other coaches' or players' press conferences unless it is real news (an injury, a transfer, a conflict). Before posting, check `python recent_web.py 40`: if a press-conference post for this match (pre- or post-match) is already there, choose another topic.

# @FComo1907: headline, bold and premium stickers on top of the @ZZoneRM style (owner, 14 Dec 2026)

«Эмодзи премиум, жирным выделение и заголовок». This changes data/como_style_zzone.md: every post now looks like this (the owner approved it on posts 21202-21219):
```
<flag><b>Короткий заголовок, о чём новость</b>

<📰 5433982607035474385> <b>Источник</b>            (only for reports and rumours; not for official news or quotes)

<👀/💼/✅/❌/🏥/💰 premium> Первый абзац, <b>имена игроков и клубов жирным</b>.

<premium> Второй абзац.

<tg-emoji emoji-id="5229073990835804268">🇮🇹</tg-emoji> @FComo1907
```
- The headline: one bold line after a premium flag (player's nationality, 🇮🇹 for the club), no colon formula, no ALL CAPS.
- Every paragraph starts with a fitting premium sticker (IDs in data/como_style_zzone.md); no plain emoji where a premium one exists; never faces.
- Player, coach and club names in bold the first time they appear; club names in straight quotes.
- Signature back to the crest sticker + @FComo1907.
- The short one-line news, the 📈 records and the result/lineup formats keep their shapes, but also get the bold headline.

# @FComo1907: quotes as a Telegram quote block (owner, 14 Dec 2026)

When someone is quoted (coach, player, director, president, journalist), write the speaker as a bold line ending with «говорит:» and put his words in a quote block:
```
<b>Карлальберто Луди говорит:</b>

<blockquote>Пока делать выводы рано, мы ждём восстановления Мойзе, однако работа на трансферном рынке ведётся.</blockquote>
```
No quotation marks inside the block. A post may have the headline and a short intro paragraph before it, and several speakers, each with his own bold line and block. This also applies to the quote captions of the press-conference card.

# @FComo1907: «» for club names, the source ALWAYS at the bottom (owner, 14 Dec 2026)

This overrides the straight quotes and the source line under the headline in the rules above:
- Club names in «ёлочки»: «Комо», «Милан», «Реал». Never straight "quotes".
- Every post ends with its source, ALWAYS, as the last line before the signature, in exactly this form (premium 📰, a space, the source name, nothing else):
  `<tg-emoji emoji-id="5433982607035474385">📰</tg-emoji> Calciomercato.com`
  For official news the source is the club («Официальный сайт «Комо»») or the league; for quotes, the outlet or channel where the words were published. Never a source line under the headline, never «X пишет».

# @FComo1907: the admins' examples of 14 Dec 2026 — the CURRENT style (overrides every format rule above)

The owner forwarded three posts to Saved Messages and said «под такой стиль дальше». Write every @FComo1907 post exactly like them (photo on top, as usual):

1. News:
```
<sticker> <b>Джошуа Зиркзи может перейти в «Комо»</b>

25-летний нападающий «Манчестер Юнайтед» может пополнить состав комасков уже этой зимой. Причина — травма Кина. Дувикас играет на износ, и ему нужен сменщик.

<b>Альберто Луди говорит:</b>

<blockquote>Пока делать выводы рано, мы ждём восстановления Мойзе, однако работа на трансферном рынке ведётся.</blockquote>

<b>Хотели бы видеть Джошуа у нас?</b>

<tg-emoji emoji-id="5433982607035474385">📰</tg-emoji> <i>Marca</i>

<tg-emoji emoji-id="5229073990835804268">🇮🇹</tg-emoji> @FComo1907
```
- First line: ONE sticker, a space, the headline in bold. 🚨 for a hot transfer or breaking story, otherwise a fitting premium sticker (a premium flag for a player, 💼 transfer, 🏥 injury, ✅ official).
- Body: 1-2 short plain paragraphs, the admins' fan voice («комаски», «у нас»), no sticker on body paragraphs, no bold inside them.
- Quotes: bold «Имя говорит:» line, then the words in a blockquote, no quote marks.
- Often end with a bold question to the fans that invites comments («Хотели бы видеть Джошуа у нас?»), not on every post.
- Source: always the last line before the signature, premium 📰, a space, the source name in italics: `📰 <i>Marca</i>`.
- Signature: premium crest + @FComo1907. Club names in «».

2. Starting XI (with the XI card): `<b>⚡️ СТАРТОВЫЙ СОСТАВ</b> ⚡️` (premium ⚡️ 5456140674028019486) and the signature. The live commentary does this.

3. Man of the match (with the MVP card): `⚽️ <b>ТАСОС ДУВИКАС - ЛУЧШИЙ ИГРОК МАТЧА</b>` (premium ⚽️ 5228780769123538897), one line with his numbers («Греческий джокер набрал 1+1 и получил оценку 8.1.»), `👏 <b>Браво!</b>` (premium 👏 5471921242866981303) and the signature. The live commentary does this.

# @FComo1907: only 3 posts a day, only reliable main news (owner, 19 Dec 2026)
"kuniga faqat 3 ta post va juda ham ishonchli va asosiy yangiliklar bo'lsin." This overrides every older posting
volume rule above (8 a day, more match posts on match day, rubrics, youth/women's filler):
- At most 3 automatic news posts per Moscow day. The news routine runs at 09:00, 14:00 and 18:00 МСК, one post at
  most each; the :30 match-day routine is switched off. Live match graphics (XI card, sub stickers, result, MVP) are separate.
- Only the main Como news of the day: official club news, Fàbregas' key words, confirmed or top-source transfer
  reports, injuries/squad news, big records. No small rumours, "club X is watching" filler, table or stats posts.
- Only very reliable sources: the club, Gazzetta, Corriere dello Sport, Sky Sport Italia, DAZN, La Provincia di Como,
  ANSA, Romano, Di Marzio, Schira, Moretto, Pedullà. Never aggregators (Fichajes.net, TMW-only, blogs, retellings).
- Nothing passes → post nothing. UPDATE 23 Dec 2026 (owner: "nimaga postlar chiqmadi"): aim for 3 posts EVERY day.
  Search deeply each run (club site, Sky, Gazzetta, La Provincia di Como, Corriere dello Sport, the named journalists).
  If there is no fresh breaking news, post the strongest reliable Como story of the last 48 h not yet in the channel:
  a club interview or official video/article, a player's interview in a top outlet, an injury/return update, a
  meaningful record or milestone, a preview of the next match. Still never fabricate, never use weak sources, never repeat.
- UPDATE 26 Dec 2026 (owner: "kuniga 3 ta post"): the routine itself makes 3 posts every Moscow day. Posts the owner
  orders by hand in a local session are extra: their posted_log line ends with " [manual]" and they do NOT count
  toward the routine's 3. Always add " [manual]" to the log line of a post made on the owner's request.

