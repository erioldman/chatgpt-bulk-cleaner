(() => {
  const PANEL_ID = 'gpt-bulk-delete-panel';
  const CHECKBOX_CLASS = 'gpt-bulk-delete-check';
  const POS_KEY = 'gpt-bulk-delete-pos';
  const CHAT_ID_RE = /\/c\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
  const TOKEN_TTL_MS = 5 * 60 * 1000;
  const MIN_REQUEST_GAP_MS = 500;

  let accessToken = null;
  let accountId = null;
  let tokenAt = 0;
  let lastRequestAt = 0;
  let countEl;
  let deleteBtn;
  let clearBtn;

  async function getAccessToken(force = false) {
    if (!force && accessToken && Date.now() - tokenAt < TOKEN_TTL_MS) return accessToken;
    const res = await fetch('/api/auth/session', { credentials: 'include', cache: 'no-store' });
    if (!res.ok) throw new Error(`Session request failed (HTTP ${res.status})`);
    const data = await res.json();
    if (!data.accessToken) throw new Error('Not logged in to ChatGPT');
    accessToken = data.accessToken;
    accountId = data.account?.account_id ?? data.account?.id ?? null;
    tokenAt = Date.now();
    return accessToken;
  }

  function authHeaders(token) {
    const deviceId = document.cookie.match(/(?:^|;\s*)oai-did=([^;]+)/)?.[1];
    return {
      Authorization: `Bearer ${token}`,
      ...(accountId ? { 'chatgpt-account-id': accountId } : {}),
      ...(deviceId ? { 'oai-device-id': deviceId } : {}),
    };
  }

  async function waitForGap() {
    const wait = lastRequestAt + MIN_REQUEST_GAP_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequestAt = Date.now();
  }

  async function requestDelete(id, token) {
    await waitForGap();
    return fetch(
      `/backend-api/conversation/id/${id}?delete_generated_artifacts=true&delete_uploaded_artifacts=true`,
      { method: 'DELETE', headers: authHeaders(token), credentials: 'include', cache: 'no-store' },
    );
  }

  async function deleteConversation(id) {
    let token = await getAccessToken();
    let res = await requestDelete(id, token);

    if (res.status === 401) {
      token = await getAccessToken(true);
      res = await requestDelete(id, token);
    }
    if (res.ok) return;

    let code = null;
    try {
      code = (await res.json())?.detail?.code;
    } catch {}

    if (res.status === 404 && code === 'conversation_deleted') return;

    if (res.status === 404) {
      await waitForGap();
      const legacy = await fetch(`/backend-api/conversation/${id}`, {
        method: 'DELETE',
        headers: authHeaders(token),
        credentials: 'include',
        cache: 'no-store',
      });
      if (legacy.ok) return;
    }

    throw new Error(`HTTP ${res.status}`);
  }

  function createCheckbox(link, id) {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.className = CHECKBOX_CLASS;
    box.dataset.chatId = id;
    box.style.cssText = [
      'position: absolute !important',
      'inset-inline-start: 6px !important',
      'top: 50% !important',
      'transform: translateY(-50%) !important',
      'z-index: 10 !important',
      'margin: 0 !important',
      'width: 16px !important',
      'height: 16px !important',
      'display: block !important',
      'opacity: 1 !important',
      'visibility: visible !important',
      'appearance: auto !important',
      'pointer-events: auto !important',
      'cursor: pointer !important',
      'accent-color: #ef4444',
    ].join('; ');

    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('change', () => updateCount());

    link.appendChild(box);
  }

  function annotate() {
    const links = document.querySelectorAll('nav a[href*="/c/"]');
    for (const link of links) {
      const match = (link.getAttribute('href') || '').match(CHAT_ID_RE);
      if (!match) continue;
      if (link.getClientRects().length === 0) continue;

      const id = match[1].toLowerCase();
      const existing = link.querySelector(`:scope > .${CHECKBOX_CLASS}`);
      if (existing) {
        if (existing.dataset.chatId === id) continue;
        existing.remove();
      }

      if (getComputedStyle(link).position === 'static') link.style.position = 'relative';
      link.style.paddingInlineStart = '28px';
      createCheckbox(link, id);
    }
    updateCount();
  }

  function updateCount() {
    if (!countEl || !deleteBtn) return;
    const boxes = document.querySelectorAll(`.${CHECKBOX_CLASS}`);
    const checked = document.querySelectorAll(`.${CHECKBOX_CLASS}:checked`);
    countEl.textContent = `${checked.length} / ${boxes.length} selected`;
    deleteBtn.disabled = checked.length === 0;
    deleteBtn.style.opacity = deleteBtn.disabled ? '0.5' : '1';
    deleteBtn.style.cursor = deleteBtn.disabled ? 'not-allowed' : 'pointer';
    if (clearBtn) {
      clearBtn.disabled = checked.length === 0;
      clearBtn.style.opacity = clearBtn.disabled ? '0.5' : '1';
      clearBtn.style.cursor = clearBtn.disabled ? 'not-allowed' : 'pointer';
    }
  }

  async function onDelete() {
    const selected = [...document.querySelectorAll(`.${CHECKBOX_CLASS}:checked`)];
    if (!selected.length) return;

    try {
      await getAccessToken();
    } catch (err) {
      countEl.textContent = err.message;
      return;
    }

    deleteBtn.disabled = true;
    deleteBtn.style.opacity = '0.5';
    deleteBtn.textContent = 'Deleting…';

    let ok = 0;
    let failed = 0;
    for (const [i, box] of selected.entries()) {
      countEl.textContent = `Deleting ${i + 1}/${selected.length}…`;
      try {
        await deleteConversation(box.dataset.chatId);
        ok++;
        const link = box.closest('a');
        ((link && link.closest('li')) || link)?.remove();
      } catch {
        failed++;
        box.checked = false;
      }
    }

    deleteBtn.textContent = 'Delete selected';
    updateCount();
    countEl.textContent = failed
      ? `${ok} deleted, ${failed} failed (reload page)`
      : `${ok} deleted`;
  }

  function applyPanelPosition(panel, x, y) {
    const maxX = Math.max(0, window.innerWidth - panel.offsetWidth);
    const maxY = Math.max(0, window.innerHeight - panel.offsetHeight);
    panel.style.left = `${Math.min(Math.max(0, x), maxX)}px`;
    panel.style.top = `${Math.min(Math.max(0, y), maxY)}px`;
    panel.style.bottom = 'auto';
  }

  function restorePanelPosition(panel) {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
    } catch {}
    if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) {
      applyPanelPosition(panel, saved.left, saved.top);
    } else {
      panel.style.bottom = '96px';
    }
  }

  function enablePanelDrag(panel) {
    let drag = null;
    panel.style.cursor = 'grab';
    panel.style.touchAction = 'none';

    panel.addEventListener('pointerdown', (e) => {
      if (e.target.closest('input, button, label')) return;
      const rect = panel.getBoundingClientRect();
      drag = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
      panel.setPointerCapture(e.pointerId);
    });
    panel.addEventListener('pointermove', (e) => {
      if (!drag) return;
      applyPanelPosition(panel, e.clientX - drag.dx, e.clientY - drag.dy);
    });
    const endDrag = () => {
      if (!drag) return;
      drag = null;
      try {
        localStorage.setItem(
          POS_KEY,
          JSON.stringify({
            left: parseInt(panel.style.left, 10),
            top: parseInt(panel.style.top, 10),
          }),
        );
      } catch {}
    };
    panel.addEventListener('pointerup', endDrag);
    panel.addEventListener('pointercancel', endDrag);
  }

  function buildPanel() {
    if (document.getElementById(PANEL_ID)) return;

    const panel = document.createElement('div');
    panel.id = PANEL_ID;
    Object.assign(panel.style, {
      position: 'fixed',
      left: '16px',
      zIndex: '2147483000',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      padding: '10px 14px',
      borderRadius: '12px',
      background: '#2f2f2f',
      color: '#ececec',
      fontFamily: 'ui-sans-serif, system-ui, sans-serif',
      fontSize: '13px',
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
    });

    const secondaryBtnStyle = {
      padding: '6px 12px',
      borderRadius: '8px',
      border: '1px solid #565656',
      background: 'transparent',
      color: '#ececec',
      fontSize: '13px',
      cursor: 'pointer',
    };

    const selectAllBtn = document.createElement('button');
    selectAllBtn.textContent = 'Select all visible';
    Object.assign(selectAllBtn.style, secondaryBtnStyle);
    selectAllBtn.addEventListener('click', () => {
      for (const box of document.querySelectorAll(`.${CHECKBOX_CLASS}`)) box.checked = true;
      updateCount();
    });

    clearBtn = document.createElement('button');
    clearBtn.textContent = 'Clear';
    Object.assign(clearBtn.style, secondaryBtnStyle);
    clearBtn.addEventListener('click', () => {
      for (const box of document.querySelectorAll(`.${CHECKBOX_CLASS}`)) box.checked = false;
      updateCount();
    });

    countEl = document.createElement('span');
    countEl.style.opacity = '0.8';
    countEl.textContent = '0 / 0 selected';

    deleteBtn = document.createElement('button');
    deleteBtn.textContent = 'Delete selected';
    Object.assign(deleteBtn.style, {
      padding: '6px 12px',
      borderRadius: '8px',
      border: 'none',
      background: '#ef4444',
      color: '#ffffff',
      fontWeight: '600',
      fontSize: '13px',
    });
    deleteBtn.addEventListener('click', onDelete);

    panel.append(selectAllBtn, clearBtn, countEl, deleteBtn);
    document.body.appendChild(panel);
    restorePanelPosition(panel);
    enablePanelDrag(panel);
    updateCount();
  }

  let scanScheduled = false;
  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    setTimeout(() => {
      scanScheduled = false;
      annotate();
    }, 300);
  }

  document.addEventListener('change', (e) => {
    if (e.target.classList?.contains(CHECKBOX_CLASS)) updateCount();
  });

  buildPanel();
  annotate();

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['href'],
  });
})();
