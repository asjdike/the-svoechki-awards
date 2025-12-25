const nominationDescriptions = {
    king: "Парень, который своей аурой, существенно влияет на атмосферу компании в этом году.",
    queen: "Девочка, которая своей аурой, существенно влияет на атмосферу компании в этом году.",
    opened: "Человек, который в этом году не был похож на себя прошлого.",
    event: "Самое громкое событие в этом году.",
    meme: "Человек, который вызывал у тебя смех и кринж.",
    style: "Человек, который по-твоему мнению, имеет самый лучший прикид.",
    charisma: "Человек, который по-твоему мнению, обладает самой выделяющейся харизмой.",
    couple: "Дай своему сердцу, отдать голос в этой номинации за тебя.",
    delivery: "Самое хайпующее, мемное событие из перечисленных, для тебя.",
};

const votedNominations = JSON.parse(
  localStorage.getItem("votedNominations") || "{}"
);

// ===================
// ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ
// ===================
let authToken = null;
let currentNomination = null;
let votingActive = false;
let votingEndTime = null;

// ===================
// АВТОРИЗАЦИЯ TELEGRAM
// ===================
function login() {
  fetch("/auth/token")
    .then(res => res.json())
    .then(data => {
      authToken = data.token;

      const botName = "svoechki_bot";
      const tgUrl = `https://t.me/${botName}?start=${authToken}`;
      window.open(tgUrl, "_blank");

      checkAuth();
    });
}

function checkAuth() {
  const interval = setInterval(() => {
    fetch(`/auth/check/${authToken}`)
      .then(res => res.json())
      .then(data => {
        if (data.ok) {
          document.getElementById("auth").innerHTML =
            "<p>✅ Вы вошли через Telegram</p>";
          clearInterval(interval);
        }
      });
  }, 2000);
}

// ===================
// СТАТУС ГОЛОСОВАНИЯ + ТАЙМЕР
// ===================
function checkVotingStatus() {
  fetch("/voting/status")
    .then(res => res.json())
    .then(data => {
      votingActive = data.active;
      votingEndTime = new Date(data.endsAt);

      if (!votingActive) {
        document.getElementById("timer").textContent =
          "⛔ Голосование завершено";
        return;
      }

      startTimer();
    });
}

function startTimer() {
  const timerEl = document.getElementById("timer");

  const interval = setInterval(() => {
    const now = new Date();
    const diff = votingEndTime - now;

    if (diff <= 0) {
      clearInterval(interval);
      timerEl.textContent = "⛔ Голосование завершено";
      votingActive = false;
      return;
    }

    const h = Math.floor(diff / 1000 / 60 / 60);
    const m = Math.floor(diff / 1000 / 60) % 60;
    const s = Math.floor(diff / 1000) % 60;

    timerEl.textContent =
      `⏱ До конца голосования: ${h}ч ${m}м ${s}с`;
  }, 1000);
}

// ===================
// ЗАГРУЗКА НОМИНАЦИЙ
// ===================
function loadNominations() {
  fetch("/nominations")
    .then(res => res.json())
    .then(nominations => {
      const mainContainer = document.getElementById("main-nominations");
      const otherContainer = document.getElementById("other-nominations");

      mainContainer.innerHTML = "";
      otherContainer.innerHTML = "";

      nominations.forEach(n => {
        const btn = document.createElement("button");
        btn.className = "nomination-btn";
        btn.dataset.id = n.id;
        btn.onclick = () => loadNomination(n.id);

        // ===== ТАЙТЛ (КАК БЫЛО) =====
        const title = document.createElement("span");
        title.className = "nomination-title";
        title.textContent = n.title;

        // ===== ОПИСАНИЕ =====
        const desc = document.createElement("span");
        desc.className = "nomination-desc";
        desc.textContent = nominationDescriptions[n.id] || "";

        btn.appendChild(title);
        btn.appendChild(desc);

        // 🔥 ГЛАВНЫЕ НОМИНАЦИИ
        if (n.id === "king" || n.id === "queen") {
          btn.classList.add("main-nomination");

          if (n.id === "king") btn.classList.add("king");
          if (n.id === "queen") btn.classList.add("queen");

          mainContainer.appendChild(btn);
        } else {
          otherContainer.appendChild(btn);
        }
      });
    });
}

// ===================
// ЗАГРУЗКА КАНДИДАТОВ
// ===================
function loadNomination(id) {
  fetch(`/nominations/${id}`)
    .then(res => res.json())
    .then(nomination => {
      currentNomination = nomination.id;

    document.getElementById("nomination-title").textContent =
    nomination.title;

      const container = document.getElementById("candidates");
      container.innerHTML = "";

      // если уже голосовал
      if (votedNominations[id]) {
        container.innerHTML = `
          <p style="color:#00ffcc;font-weight:bold;font-size:18px;">
            ✅ Голос принят: ${votedNominations[id]}
          </p>
        `;
        return;
      }

      nomination.candidates.forEach(name => {
        const div = document.createElement("div");
        div.className = "candidate";

        const span = document.createElement("span");
        span.textContent = name;

        const btn = document.createElement("button");
        btn.textContent = "Проголосовать";
        btn.onclick = () => vote(name);

        div.appendChild(span);
        div.appendChild(btn);

        container.appendChild(div);
      });
    });
}

// ===================
// ГОЛОСОВАНИЕ
// ===================
function vote(name) {
  if (!votingActive) {
    alert("Голосование завершено");
    return;
  }

  if (!authToken) {
    alert("Сначала войдите через Telegram");
    return;
  }

  fetch("/vote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      token: authToken,
      nominationId: currentNomination,
      nominee: name
    })
  })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        votedNominations[currentNomination] = name;

        localStorage.setItem(
          "votedNominations",
          JSON.stringify(votedNominations)
        );

        loadNomination(currentNomination);
        loadNominations();
      } else {
        alert(data.error || "Ошибка");
      }
    });
}

// ===================
// ФОКУС НА ГЛАВНЫХ НОМИНАЦИЯХ (DRAMA)
// ===================
document.addEventListener("click", e => {
  if (!e.target.classList.contains("main-nomination")) return;

  const nominationId = e.target.dataset.id;

  // если уже голосовал — не затемняем
  if (votedNominations[nominationId]) return;

  if (!votingActive) return;

  document.body.classList.add("dimmed");

  document
    .querySelectorAll(".main-nomination")
    .forEach(b => b.classList.remove("focused"));

  e.target.classList.add("focused");
});

function clearFocus() {
  document.body.classList.remove("dimmed");
  document
    .querySelectorAll(".main-nomination")
    .forEach(b => b.classList.remove("focused"));
}

document.addEventListener("click", e => {
  if (
    document.body.classList.contains("dimmed") &&
    !e.target.classList.contains("main-nomination")
  ) {
    clearFocus();
  }
});

// ===================
// СТАРТ
// ===================
document.addEventListener("DOMContentLoaded", () => {
  loadNominations();
  checkVotingStatus();
});