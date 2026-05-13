const form = document.querySelector("#agent-form");
const goalInput = document.querySelector("#goal");
const responseEl = document.querySelector("#response");
const traceEl = document.querySelector("#trace");
const submitBtn = document.querySelector("#submit-btn");
const statusPill = document.querySelector("#status-pill");

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function renderMarkdown(markdown) {
  const safe = escapeHtml(markdown);

  return safe
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n\n/g, "</p><p>")
    .replace(/\n/g, "<br />");
}

function renderTrace(steps) {
  if (!steps?.length) {
    traceEl.innerHTML = "<p>No tools were used for this request.</p>";
    return;
  }

  traceEl.innerHTML = steps
    .map(
      (step) => `
        <div class="trace-item">
          <span class="trace-label">${escapeHtml(step.tool)}</span>
          <pre>${escapeHtml(JSON.stringify(step.result, null, 2))}</pre>
        </div>
      `
    )
    .join("");
}

async function checkHealth() {
  try {
    const response = await fetch("/api/health");
    const data = await response.json();

    if (data.hasApiKey) {
      statusPill.textContent = `Ready on ${data.model}`;
      return;
    }

    statusPill.textContent = "Add OPENAI_API_KEY to .env";
  } catch (_error) {
    statusPill.textContent = "Server unavailable";
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const goal = goalInput.value.trim();

  if (!goal) {
    responseEl.innerHTML = "<p>Please describe the app idea first.</p>";
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Thinking...";
  responseEl.innerHTML = "<p>Builder is drafting your product blueprint...</p>";
  traceEl.innerHTML = "<p>Waiting for the agent to use tools...</p>";

  try {
    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goal })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Request failed.");
    }

    responseEl.innerHTML = `<p>${renderMarkdown(data.answer || "No response returned.")}</p>`;
    renderTrace(data.toolSteps);
  } catch (error) {
    responseEl.innerHTML = `<p>${escapeHtml(error.message)}</p>`;
    traceEl.innerHTML = "<p>The trace is unavailable because the request failed.</p>";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Generate blueprint";
  }
});

checkHealth();
