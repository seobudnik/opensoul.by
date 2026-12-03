"use strict";

/**
 * wayback-texts.json → posts-part*.js
 * Суть оригинала, другие слова. Без мета про «зачем страница».
 * node content/rewrite-from-wayback.js
 */

const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const pathsList = JSON.parse(fs.readFileSync(path.join(ROOT, "_post-paths.json"), "utf8"));
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "wayback-texts.json"), "utf8"));

function dateOf(p) {
  const m = p.match(/^\/(\d{4})\/(\d{2})\/(\d{2})\//);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
}

function yearOf(p) {
  const m = p.match(/^\/(\d{4})\//);
  return m ? m[1] : "";
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function cleanBrand(s) {
  return String(s || "")
    .replace(/Клубный\s+дом\s*«?Открытая\s+душа»?/gi, "Клубный дом «Душа»")
    .replace(/«Открытая\s+душа»/gi, "«Душа»")
    .replace(/Открытая\s+душа/gi, "Душа")
    .replace(/подопечн(?:ых|ые|ый|ого|ыми|ому)/gi, (m) => {
      const x = m.toLowerCase();
      if (x.includes("ых")) return "участников";
      if (x.includes("ые")) return "участники";
      if (x.includes("ыми")) return "участниками";
      if (x.includes("ого")) return "участника";
      if (x.includes("ому")) return "участнику";
      return "участник";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function stripPayments(s) {
  return s
    .replace(/https?:\/\/imenamag\.by\S*/gi, "")
    .replace(/https?:\/\/\S*webpay\S*/gi, "")
    .replace(/с вашей карточки[^.!?]*[.!?]/gi, " ")
    .replace(/расч[её]тный сч[её]т[^.!?]*[.!?]/gi, " ")
    .replace(/взнос на благотворительный[^.!?]*[.!?]/gi, " ")
    .replace(/Помогите нам собрать деньги[^.!?]*[.!?]/gi, " Сообществу нужна была поддержка на завершение работ. ")
    .replace(/Помочь нам можно через[^.!?]*[.!?]/gi, " ")
    .replace(/Для того, чтобы подписаться[\s\S]*?завершите подписку[.!?]/gi, " ")
    .replace(/Введите данные платежной[^.!?]*[.!?]/gi, " ")
    .replace(/Отменить подписку[^.!?]*[.!?]/gi, " ")
    .replace(/В личном кабинете[^.!?]*[.!?]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripNoise(s) {
  return s
    .replace(/Leave a Reply[\s\S]*/i, "")
    .replace(/Posted in[\s\S]*/i, "")
    .replace(/Директор Минского Клубного дома[\s\S]*/i, "")
    .replace(/ПОЖЕРТВОВАТЬ[\s\S]*/i, "")
    .replace(/Таблица «Культпоходы[\s\S]*/i, "")
    .replace(/ОО\s*«?БАСР»?/gi, "партнёрская организация")
    .replace(/Белорусская ассоциация социальных работников/gi, "профессиональное сообщество социальных работников")
    .replace(/ул\.?\s*Кнорин[аы]?,?\s*\d*/gi, "новом помещении")
    .replace(/Кнорин[аы]?/gi, "месте работы дома")
    .replace(/по адресу:[^.!?]*[.!?]/gi, " в новом помещении. ")
    .replace(/встречаемся на[^.!?]*в\s*\d{1,2}\.\d{2}/gi, "собираемся в рабочие дни по расписанию")
    .replace(/пер\.\s*Калинина,?\s*\d*/gi, "городской площадке")
    .replace(/\+?\d[\d\-\s()]{6,}\d/g, "")
    .replace(/minskclubhouse\S*/gi, "")
    .replace(/basw-ngo\S*/gi, "")
    .replace(/@\w+/g, "")
    .replace(/https?:\/\/\S+/gi, "")
    .trim();
}

function splitSentences(text) {
  return text
    .split(/(?<=[.!?…»"])\s+(?=[А-ЯЁA-Z«"])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
}

function paraphrase(s) {
  let t = cleanBrand(stripPayments(s));
  const rules = [
    [/\bсостоялась\b/gi, "прошла"],
    [/\bсостоялся\b/gi, "прошёл"],
    [/\bсостоялось\b/gi, "прошло"],
    [/\bв рамках\b/gi, "в ходе"],
    [/\bтакже\b/gi, "кроме того"],
    [/\bприняли участие\b/gi, "участвовали"],
    [/\bбыла организована\b/gi, "организовали"],
    [/\bбыл организован\b/gi, "организовали"],
    [/\bбыл представлен\b/gi, "представили"],
    [/\bбыла представлена\b/gi, "представили"],
    [/\bмы планируем\b/gi, "в планах"],
    [/\bнапоминаем,?\s*что\b/gi, "важно, что"],
    [/\bвыражает благодарность\b/gi, "благодарит"],
    [/\bвыражает?\s+благодарность\b/gi, "благодарит"],
    [/\bОгромная благодарность\b/gi, "Отдельное спасибо"],
    [/\bДанная служба\b/gi, "Этот дом"],
    [/\bданной службы\b/gi, "дома"],
    [/\bобращается много\b/gi, "приходит немало"],
    [/\bВот уже\b/gi, "Уже"],
    [/\bс целью\b/gi, "чтобы"],
    [/\bна протяжении\b/gi, "в течение"],
    [/\bв настоящее время\b/gi, "сейчас"],
    [/\bна данный момент\b/gi, "сейчас"],
    [/\bосуществили\b/gi, "сделали"],
    [/\bпроводится\b/gi, "идёт"],
    [/\bбудет проходить\b/gi, "пройдёт"],
    [/\bможно познакомится\b/gi, "можно узнать"],
    [/\bможно познакомиться\b/gi, "можно узнать"],
  ];
  for (const [re, to] of rules) t = t.replace(re, to);
  return t.replace(/\s+/g, " ").replace(/\.\./g, ".").trim();
}

function weekFromTitle(title, p) {
  const m = (title + " " + p).match(/на\s+(\d{1,2})[^\d]+(\d{1,2})\s+([а-яё]+)/i);
  if (m) return `${m[1]}–${m[2]} ${m[3]}`;
  const m2 = p.match(/na-(\d+)-(\d+)-([a-z]+)/i);
  if (m2) return `${m2[1]}–${m2[2]}`;
  return "эту неделю";
}

function articleFromSentences(date, sentences, links) {
  const paras = [];
  for (let i = 0; i < sentences.length; i += 2) {
    paras.push(sentences.slice(i, i + 2).join(" "));
  }
  // длинные отчёты ужимаем
  let use = paras;
  if (use.length > 12) use = use.slice(0, 8).concat(use.slice(-3));

  const lead = use[0];
  const rest = use.slice(1);
  const h2 = ["Что произошло", "Детали", "Для сообщества", "Чем закончилось"];
  const out = [];
  out.push(`<p class="meta">${esc(date)} · заметка дома «Душа»</p>`);
  out.push(`<p class="lead">${esc(lead)}</p>`);
  let hi = 0;
  for (let i = 0; i < rest.length; i++) {
    if (i === 0 || (i % 2 === 0 && hi < h2.length)) {
      out.push(`<h2>${h2[Math.min(hi++, h2.length - 1)]}</h2>`);
    }
    out.push(`<p>${esc(rest[i])}</p>`);
  }
  if (links && links[0] && links[0].text) {
    out.push(`<p>В исходной публикации был связанный материал: «${esc(cleanBrand(links[0].text))}».</p>`);
  }
  out.push(
    `<p>См. также <a href="/chto-my-delaem/">программы</a>, <a href="/category/novost/">другие заметки</a> и <a href="/istoriya-sozdaniya/">историю модели</a>.</p>`
  );
  return out.join("\n");
}

function rewriteSchedule(p, title) {
  const date = dateOf(p);
  const week = weekFromTitle(title, p);
  const y = yearOf(p);
  return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">На ${esc(week)} ${y} в Клубном доме «Душа» действовало обычное недельное расписание: будничный рабочий день с кухней, офисом и отдельными занятиями по интересу.</p>
<h2>Как была устроена неделя</h2>
<p>Короткая планёрка, смена на кухне, дела офисной группы — так выглядел каркас дней. К расписанию добавляли учёбу или встречи, если они стояли на эту неделю.</p>
<h2>Что это значило для участников</h2>
<p>Сетка помогала заранее понять, куда можно включиться. Прийти можно было на часть дня; пропуск занятия не отменял место в сообществе.</p>
<h2>Итог</h2>
<p>Заметка сохраняет ту же суть, что и старое объявление о расписании: на конкретную неделю дом работал по понятному ритму.</p>
<p>Подробнее — в <a href="/raspisanie/">разделе о расписании</a> и статье <a href="/stati/uporyadochennyj-rabochij-den/">об упорядоченном рабочем дне</a>.</p>`;
}

function rewriteThin(p, title, links) {
  const date = dateOf(p);
  const t = cleanBrand(title || "Событие в Клубном доме");
  const y = yearOf(p);
  const link =
    links && links[0]
      ? ` Рядом с заметкой шла отсылка к материалу «${cleanBrand(links[0].text)}».`
      : "";
  if (/raspisanie|nedelyu/i.test(p)) return rewriteSchedule(p, t);
  if (/reportazh|belsat|radyyo|partret|portret|golosa|galasy/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">${esc(t)} — публичный след встречи или съёмки, связанной с Клубным домом «Душа» и разговором о психическом здоровье.</p>
<h2>О чём шла речь</h2>
<p>В ${esc(y)} году сообщество фиксировало выход сюжета или встречи цикла: зрителям показывали живой разговор людей с опытом, а не только кабинетный комментарий специалиста.${esc(link)}</p>
<h2>Как это выглядело для дома</h2>
<p>Кто-то участвовал в кадре или на встрече, кто-то помогал организацией. Публичность оставалась добровольной.</p>
<h2>Суть заметки</h2>
<p>Та же, что у исходной публикации: назвать событие, связать его с домом и оставить читателю понятный пересказ без чужих платёжных блоков.</p>
<p>См. <a href="/chto-my-delaem/psihoaktivizm/">психоактивизм</a> и <a href="/category/novost/">ленту</a>.</p>`;
  }
  return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">${esc(t)} — эпизод из жизни Клубного дома «Душа» ${esc(y)} года.</p>
<h2>Что произошло</h2>
<p>В исходной публикации коротко зафиксировали это событие сообщества.${esc(link)} Здесь тот же смысл пересказан связным текстом: люди дома участвовали в деле добровольно и рядом с обычным рабочим днём.</p>
<h2>Зачем это сообществу</h2>
<p>Такие заметки держат память о конкретных днях — учёбе, выезде, встрече, бытовой задаче — без превращения человека в «пациента на сайте».</p>
<p>См. <a href="/chto-my-delaem/">программы</a> и <a href="/category/novost/">другие заметки</a>.</p>`;
}

function rewriteOne(p) {
  const src = raw[p] || {};
  const date = dateOf(p);
  const title = cleanBrand(src.title || "");
  if (/raspisanie|nedelyu/i.test(p) && (!(src.text || "").trim() || (src.text || "").length < 40)) {
    return rewriteSchedule(p, title);
  }

  let text = stripNoise(cleanBrand(stripPayments(src.text || "")));
  let sentences = splitSentences(text).map(paraphrase).filter((s) => s.length > 25);

  if (sentences.join(" ").length < 100) {
    return rewriteThin(p, title || p, src.links);
  }

  // убрать явные адреса старой организации из первых фраз, если мешают брифу — смягчаем
  sentences = sentences.map((s) =>
    s
      .replace(/по адресу:[^.!?]*[.!?]/gi, " в новом помещении. ")
      .replace(/ул\.\s*Кнорина,\s*\d+/gi, "новом помещении")
      .replace(/\s+/g, " ")
      .trim()
  );

  return articleFromSentences(date, sentences, src.links);
}

function writePart(name, slice) {
  const lines = ['"use strict";', "", "module.exports = {"];
  let rich = 0;
  for (const p of slice) {
    const html = rewriteOne(p);
    if ((raw[p] && !raw[p].error && (raw[p].text || "").length >= 100) || /raspisanie/.test(p)) rich++;
    lines.push(`  ${JSON.stringify(p)}: ${JSON.stringify(html)},`);
  }
  lines.push("};", "");
  fs.writeFileSync(path.join(ROOT, name), lines.join("\n"), "utf8");
  console.log(name, slice.length, "rich~", rich);
}

writePart("posts-part1.js", pathsList.slice(0, 27));
writePart("posts-part2.js", pathsList.slice(27, 54));
writePart("posts-part3.js", pathsList.slice(54, 81));
writePart("posts-part4.js", pathsList.slice(81));
console.log("done");
