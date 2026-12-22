const logWindow = document.getElementById("log-window");
const routeSelect = document.getElementById("route-select");
const levelFilter = document.getElementById("level-filter");
const clearBtn = document.getElementById("clear-btn");

const MAX_LOGS = 200;
const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit"
});

let logs = [];
let clearedAtId = 0;

function escapeHtml(value) {
  const span = document.createElement("span");
  span.textContent = String(value ?? "");
  return span.innerHTML;
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return dateFormatter.format(date).replace(",", "");
}

function renderLogs() {
  const level = levelFilter.value;
  const visibleLogs = logs.filter((item) => {
    const id = Number(item.id) || 0;
    const matchesLevel = level === "ALL" || item.level === level;
    return id > clearedAtId && matchesLevel;
  });

  logWindow.innerHTML = visibleLogs
    .map((log) => {
      const lvl = log.level || "INFO";
      return `
        <div class="log-line">
          <span class="meta" title="${escapeHtml(log.timestamp)}">[${escapeHtml(formatTime(log.timestamp))}]</span>
          <span class="lvl-${escapeHtml(lvl)}">[${escapeHtml(lvl)}]</span>
          <span class="meta">(${escapeHtml(log.event_type)})</span>
          <span>${escapeHtml(log.message)}</span>
        </div>
      `;
    })
    .join("");

  logWindow.scrollTop = logWindow.scrollHeight;
}

async function loadHistory() {
  const response = await fetch("/api/logs?limit=50");
  if (!response.ok) return;

  const data = await response.json();
  logs = data.items || [];
  clearedAtId = 0;
  renderLogs();
}

async function sendEvent(level, eventType, message) {
  await fetch("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      level,
      event_type: eventType,
      route: routeSelect.value,
      message
    })
  });
}

function connectWebSocket() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const socket = new WebSocket(`${protocol}//${location.host}/ws`);

  socket.onmessage = ({ data }) => {
    try {
      const payload = JSON.parse(data);
      if (payload.type !== "log" || !payload.data) return;

      logs.push(payload.data);
      if (logs.length > MAX_LOGS) logs.shift();
      renderLogs();
    } catch (error) {
      console.error(error);
    }
  };

  socket.onclose = () => {
    setTimeout(connectWebSocket, 2000);
  };
}

document.querySelectorAll("button[data-level]").forEach((button) => {
  button.addEventListener("click", () => {
    const { level, type, msg } = button.dataset;
    sendEvent(level, type, msg);
  });
});

clearBtn.addEventListener("click", () => {
  clearedAtId = logs.reduce((maxId, item) => Math.max(maxId, Number(item.id) || 0), clearedAtId);
  renderLogs();
});

levelFilter.addEventListener("change", renderLogs);

loadHistory().then(connectWebSocket);