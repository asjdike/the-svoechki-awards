console.log("🔥 SERVER FILE LOADED");

require('dotenv').config();
const VOTING_END = new Date("2026-01-01T00:00:00");
const { Telegraf } = require('telegraf');
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const path = require("path");

const ADMIN_KEY = "svoechki_2025_secret";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const bot = new Telegraf(process.env.BOT_TOKEN);

// ===================
// ХРАНИЛИЩА (пока в памяти)
// ===================
const sessions = {};
const votes = {}; 

const nominations = [
  {
    id: "king",
    title: "👑 SVOECHOK KING",
    candidates: [
      "Ростик", "Паша", "Кирилл", "Рустем", "Ваня",
      "Вова", "Максим", "Леша", "Влад", "Тимур", "Саша"
    ]
  },
  {
    id: "queen",
    title: "👑 LTM QUEEN",
    candidates: [
      "Ульяна", "Лера", "Гульназ", "Юля",
      "Катя", "Рита", "Снежана", "Яна"
    ]
  },
  {
    id: "opened",
    title: "🌱 Открылся по-новому",
    candidates: [
      "Влад", "Ваня", "Вова", "Катя"
    ]
  },
  {
    id: "event",
    title: "🎉 Мероприятие года",
    candidates: [
      "Др Паши",
      "Др Кати, Тимура и Яны",
      "Др Юли",
      "Др Ростика",
      "Летние дачи"
    ]
  },
  {
    id: "meme",
    title: "😂 Человек-мем года",
    candidates: [
      "Никита", "Ваня", "Леша", "Паша", "Рустем", "Катя"
    ]
  },
  {
    id: "style",
    title: "👗 Стиль года",
    candidates: [
      "Ростик", "Саша", "Кирилл", "Гульназ", "Ваня"
    ]
  },
  {
    id: "charisma",
    title: "😎 Харизма года",
    candidates: [
      "Ваня", "Кирилл", "Максим", "Тимур", "Никита", "Паша"
    ]
  },
  {
    id: "couple",
    title: "❤️ Пара года",
    candidates: [
      "Ростик и Снежана",
      "Тимур и Юля",
      "Саня и Яна",
      "Леха и Маша",
      "Кирилл и Гульназ"
    ]
  },
  {
    id: "delivery",
    title: "🚚 «Завоз» года",
    candidates: [
      "Приезд Некита в Тюмень",
      "Концовка ДР Кати, Яны и Тимура",
      "Бухич у Ростика с Ваней, Лехой, Машей, Андреем и Ангелиной Косяк",
      "Рустем разбудил Ваню на ДР Паши",
      "Вовчик, который носил пиво Вани",
      "Спящий Дима в начале года",
      "Тимур уехал в армию"
    ]
  }
];

// ===================
// АВТОРИЗАЦИЯ
// ===================
app.get('/auth/token', (req, res) => {
  const token = crypto.randomBytes(16).toString('hex');
  sessions[token] = { verified: false };
  res.json({ token });
});

bot.start((ctx) => {
  const token = ctx.message.text.split(' ')[1];

  if (!token || !sessions[token]) {
    return ctx.reply('Открой сайт и нажми «Войти через Telegram»');
  }

  sessions[token] = {
    verified: true,
    telegramId: ctx.from.id
  };

  ctx.reply('✅ Ты успешно авторизовался! Вернись на сайт.');
});

app.get('/auth/check/:token', (req, res) => {
  const session = sessions[req.params.token];
  if (session && session.verified) {
    return res.json({ ok: true });
  }
  res.json({ ok: false });
});

// ===================
// ГОЛОСОВАНИЕ
// ===================
app.post('/vote', (req, res) => {
  const now = new Date();
if (now > VOTING_END) {
  return res.status(403).json({ error: "Voting finished" });
}
  const { token, nominationId, nominee } = req.body;

  if (!token || !sessions[token] || !sessions[token].verified) {
    return res.status(401).json({ error: 'Not authorized' });
  }

  const telegramId = sessions[token].telegramId;

  if (!votes[telegramId]) {
    votes[telegramId] = {};
  }

  if (votes[telegramId][nominationId]) {
    return res.status(400).json({ error: 'Already voted in this nomination' });
  }

  votes[telegramId][nominationId] = nominee;

  console.log(
    `🗳 ${telegramId} → ${nominationId}: ${nominee}`
  );

  res.json({ success: true });
});

// ===================
// API НОМИНАЦИЙ
// ===================
app.get("/nominations", (req, res) => {
  res.json(
    nominations.map(n => ({
      id: n.id,
      title: n.title
    }))
  );
});

app.get("/nominations/:id", (req, res) => {
  const nom = nominations.find(n => n.id === req.params.id);

  if (!nom) {
    return res.status(404).json({ error: "Not found" });
  }

  res.json(nom);
});

app.get("/voting/status", (req, res) => {
  const now = new Date();
  const active = now < VOTING_END;

  res.json({
    active,
    endsAt: VOTING_END
  });
});

app.get("/admin/results", (req, res) => {
  if (req.query.key !== ADMIN_KEY) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const results = {};

  for (const telegramId in votes) {
    const userVotes = votes[telegramId];

    for (const nominationId in userVotes) {
      const nominee = userVotes[nominationId];

      if (!results[nominationId]) {
        results[nominationId] = {};
      }

      if (!results[nominationId][nominee]) {
        results[nominationId][nominee] = 0;
      }

      results[nominationId][nominee]++;
    }
  }

  res.json(results);
});

// ===================
// ЗАПУСК
// ===================
bot.launch();

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🌐 Server running on port ${PORT}`);
});