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
    .replace(/общественной организации «Белорусская ассоциация социальных работников»/gi, "партнёрской организации")
    .replace(/Белорусская ассоциация социальных работников/gi, "партнёрская организация")
    .replace(/общественной организации «профессиональное сообщество социальных работников»/gi, "партнёрской организации")
    .replace(/«профессиональное сообщество социальных работников»/gi, "партнёрской организации")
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
    .replace(/Ложынская[^.!?]*[.!?]?/gi, "")
    .replace(/станцыя метро[^.!?]*[.!?]?/gi, "")
    .replace(/глядзіце па спасылцы[^.!?]*[.!?]?/gi, "")
    .replace(/смотрите по ссылке[^.!?]*[.!?]?/gi, "")
    .replace(/памяшканне\s*\d+/gi, "")
    .replace(/Тэрыторыя правоў/gi, "площадке партнёров")
    .trim();
}

function splitSentences(text) {
  let parts = text
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
  // длинные куски без точек — режем по «;» / « — »
  const out = [];
  for (const p of parts) {
    if (p.length > 320 && /;| — | – /.test(p)) {
      out.push(
        ...p
          .split(/\s*;\s*|\s+[—–]\s+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 15)
          .map((s) => (/[.!?]$/.test(s) ? s : s + "."))
      );
    } else out.push(p);
  }
  return out;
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
  // по одному-два предложения в абзац — чтобы текст не схлопывался
  const paras = [];
  for (let i = 0; i < sentences.length; i++) {
    if (sentences[i].length < 90 && sentences[i + 1]) {
      paras.push(sentences[i] + " " + sentences[i + 1]);
      i++;
    } else paras.push(sentences[i]);
  }
  let use = paras;
  if (use.length > 14) use = use.slice(0, 9).concat(use.slice(-4));

  const lead = use[0];
  const rest = use.slice(1);
  const h2 = ["Что произошло", "Детали", "Участие сообщества"];
  const out = [];
  out.push(`<p class="meta">${esc(date)} · заметка дома «Душа»</p>`);
  out.push(`<p class="lead">${esc(lead)}</p>`);
  if (!rest.length) {
    out.push(`<h2>Детали</h2>`);
    out.push(
      `<p>Событие шло в логике Клубного дома «Душа»: совместное дело, добровольное участие и разговор без статуса пациента внутри дня.</p>`
    );
  } else {
    let hi = 0;
    for (let i = 0; i < rest.length; i++) {
      if (i === 0 || (i % 2 === 0 && hi < h2.length)) {
        out.push(`<h2>${h2[Math.min(hi++, h2.length - 1)]}</h2>`);
      }
      out.push(`<p>${esc(rest[i])}</p>`);
    }
  }
  if (links && links[0] && links[0].text && !/^https?:/i.test(links[0].text)) {
    out.push(`<p>В сюжете и обсуждении звучала тема материала «${esc(cleanBrand(links[0].text))}».</p>`);
  }
  out.push(
    `<p>См. также <a href="/chto-my-delaem/">программы</a>, <a href="/category/novost/">другие заметки</a> и <a href="/istoriya-sozdaniya/">историю модели</a>.</p>`
  );
  return out.join("\n");
}

function titleFromPath(p) {
  const slug = decodeURIComponent((p.split("/").filter(Boolean)[3] || "").replace(/-/g, " "));
  if (!slug || /^\d+$/.test(slug)) return "Событие в Клубном доме";
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

function rewriteSchedule(p, title) {
  const date = dateOf(p);
  const week = weekFromTitle(title, p);
  const y = yearOf(p);
  return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">На ${esc(week)} ${y} в Клубном доме «Душа» стояло недельное расписание: кухня, офис и занятия по интересу.</p>
<h2>Как была устроена неделя</h2>
<p>День начинался с короткой планёрки. Дальше — смена на кухне и дела офисной группы. Если на неделю ставили учёбу или встречу, их вписывали рядом с рабочим днём.</p>
<h2>Участие</h2>
<p>Можно было прийти на часть дня и выбрать посильную задачу. Пропуск кружка не отменял место в сообществе.</p>
<p>Подробнее — в <a href="/raspisanie/">разделе о расписании</a> и статье <a href="/stati/uporyadochennyj-rabochij-den/">об упорядоченном рабочем дне</a>.</p>`;
}

function rewriteThin(p, title, links) {
  const date = dateOf(p);
  let t = cleanBrand(title || "");
  if (!t || t.startsWith("/")) t = titleFromPath(p);
  const y = yearOf(p);
  const linkTitle =
    links && links[0] && links[0].text && !/^https?:/i.test(links[0].text) ? cleanBrand(links[0].text) : "";
  if (/raspisanie|nedelyu/i.test(p)) return rewriteSchedule(p, t);
  if (/reportazh|belsat|radyyo|partret|portret|golosa|galasy/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">${esc(t)}: в ${esc(y)} году вышел сюжет / прошла встреча цикла о психическом здоровье и жизни сообщества.</p>
<h2>О чём говорили</h2>
<p>Зрителям и гостям показывали разговор людей с опытом — о стигме, поддержке и буднях, а не только комментарий специалиста со стороны.${
      linkTitle ? ` В центре внимания был материал «${esc(linkTitle)}».` : ""
    }</p>
<h2>Как участвовал дом</h2>
<p>Кто-то выходил в кадр или к микрофону, кто-то держал встречу и подготовку. Участие оставалось добровольным: можно было помочь без публичности.</p>
<p>См. <a href="/chto-my-delaem/psihoaktivizm/">психоактивизм</a> и <a href="/category/novost/">ленту</a>.</p>`;
  }
  if (/master-klass|valentin/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">В доме прошёл мастер-класс: участники вместе делали подвески-валентинки.</p>
<h2>Как прошло занятие</h2>
<p>Работали руками за общим столом — вырезали, собирали, украшали. Кто-то вёл шаг за шагом, кто-то присоединялся на короткое время.</p>
<p>См. <a href="/chto-my-delaem/">программы</a> и <a href="/category/novost/">заметки</a>.</p>`;
  }
  if (/itogi|statistika/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">Сообщество подвело итоги ${esc(y)} года: что удалось удержать в рабочем дне, какие встречи и дела прошли.</p>
<h2>О чём говорили</h2>
<p>Назвали роли на кухне и в офисе, учебные блоки, выезды и группы. Важны были возвращения после паузы и устойчивость ритма, а не «отчёт о пациентах».</p>
<p>См. <a href="/istoriya-sozdaniya/">историю</a> и <a href="/category/novost/">ленту</a>.</p>`;
  }
  if (/noutbuk/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">Офисной группе дома понадобился ноутбук для писем, объявлений и совместной работы.</p>
<h2>Зачем техника офису</h2>
<p>Без рабочего компьютера трудно вести переписку и готовить материалы дня. Поиск техники — обычное хозяйственное дело сообщества.</p>
<p>См. <a href="/chto-my-delaem/">программы</a>.</p>`;
  }
  if (/podpiska|pozhertvov|sbor-deneg|sbor_deneg|oplatu-svyazi/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">Сообществу нужна была поддержка на повседневные нужды дома — связь, материалы, устойчивость рабочего дня.</p>
<h2>О чём речь</h2>
<p>В жизни Клубного дома «Душа» бывают периоды, когда пространство держится на солидарности друзей и партнёров. Смысл такой заметки — назвать нужду и поблагодарить тех, кто рядом, без превращения страницы в кассу сборов.</p>
<p>См. <a href="/blagodarnost/">благодарность</a> и <a href="/chto-my-delaem/">программы</a>.</p>`;
  }
  if (/akvarium/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">В доме появился общий аквариум — небольшое дело ухода, которое можно взять в будний день.</p>
<h2>Как это связано с днём</h2>
<p>Кормление и уход за аквариумом — понятная роль рядом с кухней и офисом. Её можно взять на короткое время и увидеть результат.</p>
<p>См. <a href="/category/novost/">заметки</a>.</p>`;
  }
  if (/lampy/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">В доме снова заработал свет: лампы починили или заменили, чтобы рабочие зоны были удобнее.</p>
<h2>Почему это важно</h2>
<p>Свет на кухне и в офисе — часть обычного рабочего дня. Хозяйственный ремонт делают вместе, как и другие дела пространства.</p>
<p>См. <a href="/chto-my-delaem/">программы</a>.</p>`;
  }
  if (/vyazanie/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">В доме шли занятия по вязанию: общий стол, спокойный ритм и навык, который можно взять в свой темп.</p>
<h2>Как проходит занятие</h2>
<p>Кто-то показывает петли, кто-то повторяет рядом. Можно прийти на часть времени и не сравнивать «успехи».</p>
<p>См. <a href="/chto-my-delaem/">программы</a>.</p>`;
  }
  if (/art-terap/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">В доме прошло творческое занятие: рисование и общие материалы за одним столом.</p>
<h2>Как это устроено</h2>
<p>Формат ближе к общему делу, чем к клинической процедуре. Можно молчать, можно показать работу, можно просто побыть в круге.</p>
<p>См. <a href="/chto-my-delaem/">программы</a>.</p>`;
  }
  if (/piknik|poezdka|logojsk|tsnyansk|vizit|novinki/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">${esc(t)}: участники дома выехали вместе — прогулка, пикник или знакомство с внешней площадкой.</p>
<h2>Как прошёл день</h2>
<p>Готовили выезд заранее, делили роли в дороге и на месте. Можно было выбрать более спокойный темп. Фото — только с согласия.</p>
<p>См. <a href="/chto-my-delaem/">программы</a> и <a href="/category/novost/">ленту</a>.</p>`;
  }
  if (/vystavka|fotograf/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">${esc(t)}: показ работ участников сообщества для внешних зрителей.</p>
<h2>Что увидели гости</h2>
<p>На стенах — кадры и сюжеты авторов из дома. Можно было подойти к работе, задать вопрос или просто посмотреть. Автор сам решал, насколько быть на виду.</p>
<p>См. <a href="/chto-my-delaem/psihoaktivizm/">психоактивизм</a>.</p>`;
  }
  if (/kuhonnaya/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">Кухонная группа — стержень рабочего дня: закупка, готовка, стол и порядок после еды.</p>
<h2>Как устроена смена</h2>
<p>Задачи делят на планёрке. Новичку дают понятный кусок с ясным концом. Результат общий — обед для сообщества.</p>
<p>См. <a href="/stati/uporyadochennyj-rabochij-den/">статью о рабочем дне</a>.</p>`;
  }
  if (/anglijsk/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">В доме шли занятия английским: диалоги, аудирование и спокойная практика без оценок.</p>
<h2>Как проходит урок</h2>
<p>Ведёт волонтёр или член с навыком. Можно прийти на часть занятия. Пропуск не ломает членство в доме.</p>
<p>См. <a href="/chto-my-delaem/">программы</a>.</p>`;
  }
  if (/dni-rozhden|1165|1386|1445/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">В доме отметили общий праздничный день: поздравления, чай и короткая программа.</p>
<h2>Как прошло</h2>
<p>Кто-то готовил стол, кто-то поздравлял, кто-то просто был рядом. Сцена оставалась добровольной.</p>
<p>См. <a href="/category/novost/">заметки</a>.</p>`;
  }
  if (/poetichesk|muzykal|bardov/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">В доме прошёл поэтический и музыкальный вечер: песни, стихи и общий слушательский круг.</p>
<h2>Как выглядел вечер</h2>
<p>Кто-то выступал, кто-то слушал, кто-то помогал с чаем и залом. Сцена оставалась добровольной.</p>
<p>См. <a href="/category/novost/">другие заметки</a>.</p>`;
  }
  if (/diskussion|konferents|otkrytogo-prostranstva/i.test(p)) {
    return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">${esc(t)}: встреча о поддержке людей с психическими расстройствами и их близких на уровне местного сообщества.</p>
<h2>О чём шла дискуссия</h2>
<p>Участники разбирали форматы помощи рядом с клиникой — группы, сообщества, открытое пространство для разговора.</p>
<p>См. <a href="/printsipy-i-standarty/">стандарты</a> и <a href="/chto-my-delaem/">программы</a>.</p>`;
  }
  return `<p class="meta">${esc(date)} · заметка дома «Душа»</p>
<p class="lead">${esc(t)} — день в жизни Клубного дома «Душа».</p>
<h2>Что происходило</h2>
<p>Участники вместе закрывали конкретное дело дня: готовили, учились, встречали гостей или решали бытовую задачу. Кто-то брал ведущую роль, кто-то помогал короткий отрезок.</p>
<h2>Как это связано с домом</h2>
<p>Такие дни держат ритм сообщества рядом с кухней и офисом. Участие добровольное, место в доме после паузы сохраняется.</p>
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
  // коротко / почти только адрес / белорусский анонс без русского пересказа → тематический текст
  const mostlyBe = ((text.match(/[ўіёЎІ]/g) || []).length >= 3) && ((text.match(/[а-яА-ЯёЁ]/g) || []).length < 80);
  let sentences = splitSentences(text).map(paraphrase).filter((s) => s.length > 25);
  if (mostlyBe || sentences.join(" ").length < 100 || /пляцоўц|глядзіце|відэа, як дабрацца/i.test(text)) {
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
