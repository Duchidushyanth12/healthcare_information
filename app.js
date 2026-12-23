(() => {
  "use strict";

  const SESSION_KEY_STORAGE = "health_assistant_gemini_key";

  const state = {
    topic: "All topics",
    language: "English",
    history: [],
    latestEvidence: [],
    sending: false,
    drawerOpen: false,
    sidebarOpen: false,
    apiKey: sessionStorage.getItem(SESSION_KEY_STORAGE) || "",
    mode: "local",
  };

  // Elements
  const el = {
    sidebar: document.getElementById("sidebar"),
    scrim: document.getElementById("scrim"),
    openSidebarBtn: document.getElementById("openSidebarBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    newChatBtn: document.getElementById("newChatBtn"),
    topicList: document.getElementById("topicList"),
    activeTopicLabel: document.getElementById("activeTopicLabel"),
    sourceDocs: document.getElementById("sourceDocs"),
    docStats: document.getElementById("docStats"),
    fileUploadInput: document.getElementById("fileUploadInput"),
    uploadStatus: document.getElementById("uploadStatus"),
    openSettingsBtn: document.getElementById("openSettingsBtn"),
    modeDot: document.getElementById("modeDot"),
    modeLabel: document.getElementById("modeLabel"),
    langButtons: Array.from(document.querySelectorAll(".lang-btn")),
    toggleEvidenceBtn: document.getElementById("toggleEvidenceBtn"),
    evidenceCount: document.getElementById("evidenceCount"),
    evidenceDrawer: document.getElementById("evidenceDrawer"),
    closeEvidenceBtn: document.getElementById("closeEvidenceBtn"),
    evidenceBody: document.getElementById("evidenceBody"),
    chatScroll: document.getElementById("chatScroll"),
    emptyState: document.getElementById("emptyState"),
    starterList: document.getElementById("starterList"),
    messageList: document.getElementById("messageList"),
    chatForm: document.getElementById("chatForm"),
    questionInput: document.getElementById("questionInput"),
    sendBtn: document.getElementById("sendBtn"),
    settingsModal: document.getElementById("settingsModal"),
    settingsForm: document.getElementById("settingsForm"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    cancelSettingsBtn: document.getElementById("cancelSettingsBtn"),
    clearKeyBtn: document.getElementById("clearKeyBtn"),
    apiKeyInput: document.getElementById("apiKeyInput"),
    settingsModeDot: document.getElementById("settingsModeDot"),
    settingsModeTitle: document.getElementById("settingsModeTitle"),
    settingsModeDesc: document.getElementById("settingsModeDesc"),
  };

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInline(text) {
    let out = escapeHtml(text);
    out = out.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/\*(.+?)\*/g, "<em>$1</em>");
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    return out;
  }

  function renderMarkdownSafe(raw) {
    const lines = String(raw || "").split(/\r?\n/);
    const html = [];
    let inList = false;

    const closeList = () => {
      if (inList) {
        html.push("</ul>");
        inList = false;
      }
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }
      if (/^[-•]\s+/.test(trimmed)) {
        if (!inList) {
          html.push("<ul>");
          inList = true;
        }
        html.push(`<li>${formatInline(trimmed.replace(/^[-•]\s+/, ""))}</li>`);
      } else {
        closeList();
        html.push(`<p>${formatInline(trimmed)}</p>`);
      }
    }
    closeList();
    return html.join("");
  }

  function authHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (state.apiKey) {
      headers["X-Gemini-Key"] = state.apiKey;
    }
    return headers;
  }

  function updateModeUI(mode) {
    state.mode = mode;
    const isGemini = mode === "gemini";
    el.modeDot.classList.toggle("is-gemini", isGemini);
    el.modeLabel.textContent = isGemini ? "Gemini RAG active" : "Handbook excerpt mode";
    el.settingsModeDot.classList.toggle("is-gemini", isGemini);
    el.settingsModeTitle.textContent = isGemini
      ? "Gemini RAG active"
      : "Handbook excerpt mode";
    el.settingsModeDesc.textContent = isGemini
      ? "Answers are synthesized by Gemini strictly from retrieved handbook passages."
      : "Answers are extracted directly from the most relevant PDF passages. Add a Gemini key for AI synthesis & Telugu responses.";
  }

  function renderTopics(categories, categoryCounts, totalPages) {
    const allItems = [
      { name: "All topics", count: totalPages },
      ...categories
        .filter((c) => c !== "General Healthcare")
        .map((c) => ({ name: c, count: categoryCounts[c] || 0 })),
    ];

    el.topicList.innerHTML = "";
    for (const item of allItems) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "topic-btn" + (state.topic === item.name ? " is-active" : "");
      btn.dataset.topic = item.name;
      btn.setAttribute("aria-pressed", String(state.topic === item.name));

      const labelSpan = document.createElement("span");
      labelSpan.textContent = item.name;
      const countSpan = document.createElement("span");
      countSpan.className = "topic-btn-count";
      countSpan.textContent = item.count ? `${item.count}p` : "";

      btn.append(labelSpan, countSpan);
      btn.addEventListener("click", () => {
        state.topic = item.name;
        el.activeTopicLabel.textContent = item.name;
        Array.from(el.topicList.querySelectorAll(".topic-btn")).forEach((b) => {
          const active = b.dataset.topic === state.topic;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        closeOverlaysOnMobile();
      });
      el.topicList.appendChild(btn);
    }
  }

  function renderSourceDocs(docs, pageCount) {
    el.docStats.textContent = `${docs.length} · ${pageCount}p`;
    el.sourceDocs.innerHTML = "";
    for (const name of docs) {
      const li = document.createElement("li");
      li.className = "source-doc-item";
      li.title = name;
      li.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
        </svg>
        <span class="source-doc-name">${escapeHtml(name)}</span>
      `;
      el.sourceDocs.appendChild(li);
    }
  }

  async function loadStatus() {
    try {
      const headers = state.apiKey ? { "X-Gemini-Key": state.apiKey } : {};
      const res = await fetch("/api/status", { headers });
      if (!res.ok) return;
      const data = await res.json();
      renderTopics(data.categories || [], data.category_counts || {}, data.page_count || 0);
      renderSourceDocs(data.documents || [], data.page_count || 0);
      updateModeUI(data.mode || "local");
    } catch {
      el.docStats.textContent = "Offline";
    }
  }

  function renderEvidence(evidenceList, highlightPage = null) {
    state.latestEvidence = evidenceList || [];
    if (!state.latestEvidence.length) {
      el.evidenceCount.hidden = true;
      el.evidenceBody.innerHTML = `
        <div class="drawer-empty">
          <p>No matching passages were retrieved for the latest question. Try rephrasing or selecting <strong>All topics</strong>.</p>
        </div>
      `;
      return;
    }

    el.evidenceCount.textContent = String(state.latestEvidence.length);
    el.evidenceCount.hidden = false;

    el.evidenceBody.innerHTML = state.latestEvidence
      .map((item) => {
        const highlighted = highlightPage !== null && Number(item.page) === Number(highlightPage);
        const relevance = Math.round((item.score || 0) * 100);
        return `
          <article class="evidence-card${highlighted ? " is-highlighted" : ""}" data-page="${item.page}">
            <div class="evidence-card-head">
              <span class="evidence-cat">${escapeHtml(item.category)}</span>
              <span class="evidence-page">Page ${item.page}</span>
            </div>
            <div class="evidence-source-meta">
              <span>${escapeHtml(item.source)}</span>
              <span>Match ${relevance}%</span>
            </div>
            <p class="evidence-text">${escapeHtml(item.text)}</p>
          </article>
        `;
      })
      .join("");

    if (highlightPage !== null) {
      const target = el.evidenceBody.querySelector(`[data-page="${highlightPage}"]`);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function updateScrim() {
    const mobileSidebar = window.innerWidth <= 820 && state.sidebarOpen;
    const mobileDrawer = window.innerWidth <= 1120 && state.drawerOpen;
    el.scrim.hidden = !(mobileSidebar || mobileDrawer);
  }

  function setDrawerOpen(open) {
    state.drawerOpen = open;
    el.evidenceDrawer.hidden = !open;
    el.toggleEvidenceBtn.classList.toggle("is-open", open);
    el.toggleEvidenceBtn.setAttribute("aria-expanded", String(open));
    updateScrim();
  }

  function setSidebarOpen(open) {
    state.sidebarOpen = open;
    el.sidebar.classList.toggle("is-open", open);
    updateScrim();
  }

  function closeOverlaysOnMobile() {
    if (window.innerWidth <= 820) setSidebarOpen(false);
    if (window.innerWidth <= 1120 && state.drawerOpen) setDrawerOpen(false);
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      el.chatScroll.scrollTop = el.chatScroll.scrollHeight;
    });
  }

  function appendUserMessage(text) {
    el.emptyState.hidden = true;
    el.messageList.hidden = false;

    const article = document.createElement("article");
    article.className = "msg msg-user";
    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";
    bubble.textContent = text;
    article.appendChild(bubble);
    el.messageList.appendChild(article);
    scrollToBottom();
  }

  function appendLoadingRow() {
    const row = document.createElement("div");
    row.className = "msg msg-assistant";
    row.id = "loadingRow";
    row.innerHTML = `
      <div class="typing-row" role="status" aria-live="polite">
        <span class="spinner" aria-hidden="true"></span>
        <span>Searching handbook…</span>
      </div>
    `;
    el.messageList.appendChild(row);
    scrollToBottom();
    return row;
  }

  function appendAssistantMessage(payload, question) {
    const article = document.createElement("article");
    article.className = "msg msg-assistant";

    const modeText = payload.mode === "gemini" ? "Gemini · Grounded" : "Handbook excerpt";
    const roleLabel = document.createElement("div");
    roleLabel.className = "msg-role-label";
    roleLabel.innerHTML = `
      <span class="msg-role-dot" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
          <path d="M12 5v14M5 12h14"/>
        </svg>
      </span>
      <span>Health Guide</span>
      <span class="msg-mode-tag">· ${modeText}</span>
    `;

    const body = document.createElement("div");
    body.className = "msg-body";
    body.innerHTML = renderMarkdownSafe(payload.answer);

    if (payload.notice) {
      const notice = document.createElement("div");
      notice.className = "msg-notice";
      notice.textContent = payload.notice;
      body.appendChild(notice);
    }

    article.append(roleLabel, body);

    if (payload.safety) {
      const safetyBox = document.createElement("div");
      safetyBox.className = "safety-box";
      safetyBox.setAttribute("role", "alert");
      safetyBox.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/>
          <line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
        <div>
          <strong>${escapeHtml(payload.safety.title)}</strong><br/>
          ${formatInline(payload.safety.message)}
        </div>
      `;
      article.appendChild(safetyBox);
    }

    // Sources + actions bar
    const metaBar = document.createElement("div");
    metaBar.className = "msg-meta-bar";

    const chips = document.createElement("div");
    chips.className = "source-chips";
    for (const src of payload.sources || []) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "source-chip";
      chip.innerHTML = `<span class="source-chip-page">p. ${src.page}</span><span>${escapeHtml(src.category)}</span>`;
      chip.addEventListener("click", () => {
        renderEvidence(payload.evidence || [], src.page);
        setDrawerOpen(true);
      });
      chips.appendChild(chip);
    }

    const actions = document.createElement("div");
    actions.className = "msg-actions";

    const feedbackNote = document.createElement("span");
    feedbackNote.className = "feedback-note";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "msg-action-btn";
    copyBtn.title = "Copy answer";
    copyBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
      </svg>
      <span>Copy</span>
    `;
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(payload.answer);
        copyBtn.querySelector("span").textContent = "Copied";
        setTimeout(() => (copyBtn.querySelector("span").textContent = "Copy"), 1500);
      } catch {
        // Ignore clipboard denial
      }
    });

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "msg-action-btn";
    upBtn.setAttribute("aria-label", "Mark answer helpful");
    upBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
      </svg>
    `;

    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "msg-action-btn";
    downBtn.setAttribute("aria-label", "Mark answer not helpful");
    downBtn.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/>
      </svg>
    `;

    const sendFeedback = async (rating, activeBtn, otherBtn) => {
      activeBtn.classList.add("is-selected");
      otherBtn.classList.remove("is-selected");
      try {
        const res = await fetch("/api/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating, question }),
        });
        if (res.ok) {
          const data = await res.json();
          feedbackNote.textContent = rating === "helpful" ? "Saved" : "Noted";
          feedbackNote.title = data.message || "";
        }
      } catch {
        // Non-blocking
      }
    };

    upBtn.addEventListener("click", () => sendFeedback("helpful", upBtn, downBtn));
    downBtn.addEventListener("click", () => sendFeedback("not_helpful", downBtn, upBtn));

    actions.append(feedbackNote, copyBtn, upBtn, downBtn);
    metaBar.append(chips, actions);
    article.appendChild(metaBar);

    el.messageList.appendChild(article);
    scrollToBottom();
  }

  async function sendQuestion(rawText) {
    const question = String(rawText || "").trim();
    if (!question || state.sending) return;

    state.sending = true;
    el.sendBtn.disabled = true;
    el.questionInput.value = "";
    autoResizeComposer();

    appendUserMessage(question);
    const loadingRow = appendLoadingRow();

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          question,
          topic: state.topic,
          language: state.language,
          history: state.history.slice(-6),
        }),
      });

      const data = await res.json();
      loadingRow.remove();

      if (!res.ok) {
        appendAssistantMessage(
          {
            answer: data.detail || "Something went wrong while looking up the handbook. Please try again.",
            sources: [],
            evidence: [],
            mode: "local",
          },
          question
        );
        return;
      }

      state.history.push({ role: "user", content: question });
      state.history.push({ role: "assistant", content: data.answer });

      appendAssistantMessage(data, question);
      renderEvidence(data.evidence || []);
      updateModeUI(data.mode || "local");
    } catch {
      loadingRow.remove();
      appendAssistantMessage(
        {
          answer: "Could not reach the local server. Please confirm the app is running and try again.",
          sources: [],
          evidence: [],
          mode: "local",
        },
        question
      );
    } finally {
      state.sending = false;
      el.sendBtn.disabled = !el.questionInput.value.trim();
      el.questionInput.focus();
    }
  }

  function autoResizeComposer() {
    el.questionInput.style.height = "auto";
    el.questionInput.style.height = Math.min(el.questionInput.scrollHeight, 140) + "px";
  }

  function resetConversation() {
    state.history = [];
    state.latestEvidence = [];
    el.messageList.innerHTML = "";
    el.messageList.hidden = true;
    el.emptyState.hidden = false;
    el.evidenceCount.hidden = true;
    el.evidenceBody.innerHTML = `
      <div class="drawer-empty">
        <p>Ask a question to inspect the exact handbook passages and PDF page numbers behind the answer.</p>
      </div>
    `;
    el.questionInput.value = "";
    autoResizeComposer();
    el.sendBtn.disabled = true;
    closeOverlaysOnMobile();
    el.questionInput.focus();
  }

  // Event bindings
  el.chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    sendQuestion(el.questionInput.value);
  });

  el.questionInput.addEventListener("input", () => {
    autoResizeComposer();
    el.sendBtn.disabled = state.sending || !el.questionInput.value.trim();
  });

  el.questionInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(el.questionInput.value);
    }
  });

  el.starterList.addEventListener("click", (e) => {
    const btn = e.target.closest(".starter-item");
    if (!btn) return;
    sendQuestion(btn.dataset.question);
  });

  el.newChatBtn.addEventListener("click", resetConversation);

  el.langButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.language = btn.dataset.lang;
      el.langButtons.forEach((b) => {
        const active = b.dataset.lang === state.language;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
    });
  });

  el.toggleEvidenceBtn.addEventListener("click", () => setDrawerOpen(!state.drawerOpen));
  el.closeEvidenceBtn.addEventListener("click", () => setDrawerOpen(false));
  el.openSidebarBtn.addEventListener("click", () => setSidebarOpen(true));
  el.closeSidebarBtn.addEventListener("click", () => setSidebarOpen(false));
  el.scrim.addEventListener("click", () => {
    setSidebarOpen(false);
    if (window.innerWidth <= 1120) setDrawerOpen(false);
  });

  // Upload document
  el.fileUploadInput.addEventListener("change", async () => {
    const file = el.fileUploadInput.files && el.fileUploadInput.files[0];
    if (!file) return;
    el.uploadStatus.className = "upload-status";
    el.uploadStatus.textContent = "Indexing document…";

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        el.uploadStatus.classList.add("is-error");
        el.uploadStatus.textContent = data.detail || "Could not add document.";
      } else {
        el.uploadStatus.classList.add("is-success");
        el.uploadStatus.textContent = `Added ${data.filename} (${data.pages_added}p).`;
        renderTopics(data.stats.categories, data.stats.category_counts, data.stats.page_count);
        renderSourceDocs(data.stats.documents, data.stats.page_count);
      }
    } catch {
      el.uploadStatus.classList.add("is-error");
      el.uploadStatus.textContent = "Upload failed. Try again.";
    } finally {
      el.fileUploadInput.value = "";
    }
  });

  // Settings modal
  const openSettings = () => {
    el.apiKeyInput.value = state.apiKey;
    el.settingsModal.showModal();
  };
  el.openSettingsBtn.addEventListener("click", openSettings);
  el.closeSettingsBtn.addEventListener("click", () => el.settingsModal.close());
  el.cancelSettingsBtn.addEventListener("click", () => el.settingsModal.close());

  el.clearKeyBtn.addEventListener("click", () => {
    state.apiKey = "";
    sessionStorage.removeItem(SESSION_KEY_STORAGE);
    el.apiKeyInput.value = "";
    loadStatus();
  });

  el.settingsForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const key = el.apiKeyInput.value.trim();
    state.apiKey = key;
    if (key) {
      sessionStorage.setItem(SESSION_KEY_STORAGE, key);
    } else {
      sessionStorage.removeItem(SESSION_KEY_STORAGE);
    }
    el.settingsModal.close();
    loadStatus();
  });

  // Global keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      el.questionInput.focus();
    } else if (e.key === "Escape") {
      if (state.sidebarOpen) setSidebarOpen(false);
      if (window.innerWidth <= 1120 && state.drawerOpen) setDrawerOpen(false);
    }
  });

  window.addEventListener("resize", updateScrim);

  // Initialize
  loadStatus();
})();
