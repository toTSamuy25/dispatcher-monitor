const logWindow = document.getElementById("log-window");
const routeSelect = document.getElementById("route-select");
const levelFilter = document.getElementById("level-filter");
const clearBtn = document.getElementById("clear-btn");

let logsCache = [];
let clearedAtId = 0;

const esc = (v) => {
  const el = document.createElement("span");
  el.textContent = String(v ?? "");
  return el.innerHTML;
};

function formatTimestamp(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(date).replace(",", "");
}

function renderLogs() {
  const lvlFilter = levelFilter.value;
  const rows = logsCache.filter((item) => {
    const id = Number(item.id) || 0;
    if (id <= clearedAtId) return false;
    return lvlFilter === "ALL" || item.level === lvlFilter;
  });

  logWindow.innerHTML = rows.map((log) => {
    const lvl = log.level || "INFO";
    const rawTs = esc(log.timestamp);
    const formattedTs = esc(formatTimestamp(log.timestamp));
    return `<div class="log-line">` +
      `<span class="meta" title="${rawTs}">[${formattedTs}]</span> ` +
      `<span class="lvl-${esc(lvl)}">[${esc(lvl)}]</span> ` +
      `<span class="meta">(${esc(log.event_type)})</span> ` +
      `<span>${esc(log.message)}</span>` +
      `</div>`;
  }).join("");
  logWindow.scrollTop = logWindow.scrollHeight;
}

async function loadHistory() {
  const res = await fetch("/api/logs?limit=50");
  if (!res.ok) return;
  const data = await res.json();
  logsCache = data.items || [];
  clearedAtId = 0;
  renderLogs();
}

async function sendEvent(level, eventType, message) {
  await fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ level, event_type: eventType, route: routeSelect.value, message })
  });
}

function connectWebSocket() {
  const scheme = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${scheme}//${location.host}/ws`);

  ws.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.type === "log" && payload.data) {
        logsCache.push(payload.data);
        if (logsCache.length > 200) logsCache.shift();
        renderLogs();
      }
    } catch (err) {
      console.error(err);
    }
  };

  ws.onclose = () => {
    setTimeout(connectWebSocket, 2000);
  };
}

document.querySelectorAll("button[data-level]").forEach((btn) => {
  btn.addEventListener("click", () => {
    sendEvent(btn.dataset.level, btn.dataset.type, btn.dataset.msg);
  });
});

clearBtn.addEventListener("click", () => {
  const maxId = logsCache.reduce((m, item) => Math.max(m, Number(item.id) || 0), 0);
  clearedAtId = Math.max(clearedAtId, maxId);
  renderLogs();
});

levelFilter.addEventListener("change", renderLogs);

loadHistory().then(connectWebSocket);