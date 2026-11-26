/* AMATYA — Personal OS (client-only PWA). Memory lives in this browser's localStorage. */
'use strict';
const $ = s => document.querySelector(s);
const STORE = 'amatya.v1';
const today = () => new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 8);
const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- memory ---------- */
const SEED = {
  settings: { key: '', model: 'gemini-flash-latest', tts: false },
  profile: [
    { k: 'Name', v: 'Aditya', d: today() },
    { k: 'Location', v: 'India (INR)', d: today() },
    { k: 'Device', v: 'Phone only', d: today() },
    { k: 'AI budget', v: '₹0, free tools only', d: today() },
  ],
  projects: [
    { id: 'p1', name: 'AMATYA OS', status: 'active', priority: 1, next: 'Ship v0.1 to phone', hist: [] },
    { id: 'p2', name: 'Elytra', status: 'active', priority: 2, next: 'Build demo bakery site', hist: [] },
    { id: 'p3', name: 'CLAT UG 2027', status: 'self-managed', priority: 1, next: 'Exam 6 Dec 2026', hist: [] },
    { id: 'p4', name: 'Macredat Daily', status: 'parked', priority: 4, next: 'Revisit after Elytra profit', hist: [] },
  ],
  goals: [
    { id: 'g1', text: 'AMATYA v1.0 running daily on phone', deadline: '2026-12-06', done: false },
    { id: 'g2', text: 'First paid Elytra client', deadline: '2027-01-15', done: false },
  ],
  tasks: [], ledger: [], decisions: [
    { id: 'D-004', date: today(), context: 'Need a personal AI OS on ₹0 budget, phone only',
      decision: 'Build AMATYA as a free PWA on Gemini free tier; memory stored on-device',
      reasoning: 'Zero cost, no server, works offline for data', expected: 'v1.0 in 1–2 weeks', actual: '' },
  ], lessons: [], reviews: [], chat: [],
};
let M = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(STORE)); if (d) return { ...structuredClone(SEED), ...d }; } catch {}
  return structuredClone(SEED);
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(M)); } catch (e) { toast('Storage full or blocked'); } }

/* ---------- actions the AI may emit ---------- */
const ACTIONS = {
  task_add: a => { M.tasks.push({ id: uid(), text: a.text, date: a.date || today(), done: false }); return 'TASK +'; },
  task_done: a => { const t = M.tasks.find(t => t.id === a.id || t.text === a.text); if (t) t.done = true; return 'TASK ✓'; },
  ledger: a => { M.ledger.push({ id: uid(), date: a.date || today(), acct: a.acct || 'Personal', desc: a.desc, amt: Number(a.amt) }); return 'LEDGER ' + (a.amt > 0 ? '+' : '') + inr(a.amt); },
  decision: a => { const id = 'D-' + String(M.decisions.length + 1).padStart(3, '0');
    M.decisions.push({ id, date: today(), context: a.context, decision: a.decision, reasoning: a.reasoning, expected: a.expected, actual: '' }); return 'DECISION ' + id; },
  decision_outcome: a => { const d = M.decisions.find(d => d.id === a.id); if (d) d.actual = (d.actual ? d.actual + ' | ' : '') + today() + ': ' + a.actual; return 'OUTCOME ' + a.id; },
  lesson: a => { M.lessons.push({ date: today(), text: a.text }); return 'LESSON +'; },
  profile: a => { M.profile.push({ k: a.key, v: a.value, d: today() }); return 'PROFILE ' + a.key; },
  project: a => { let p = M.projects.find(p => p.name.toLowerCase() === String(a.name).toLowerCase());
    if (!p) { p = { id: uid(), name: a.name, hist: [] }; M.projects.push(p); }
    else p.hist.push({ d: today(), status: p.status, next: p.next });
    Object.assign(p, { status: a.status ?? p.status, next: a.next ?? p.next, priority: a.priority ?? p.priority }); return 'PROJECT ' + a.name; },
  goal: a => { M.goals.push({ id: uid(), text: a.text, deadline: a.deadline || '', done: false }); return 'GOAL +'; },
  review: a => { M.reviews.push({ date: today(), text: a.text }); return 'REVIEW +'; },
};
function applyActions(text) {
  const done = [];
  const clean = text.replace(/<<ACT\s*(\{[\s\S]*?\})\s*>>/g, (_, json) => {
    try { const a = JSON.parse(json); const fn = ACTIONS[a.op]; if (fn) done.push(fn(a)); } catch {}
    return '';
  }).trim();
  if (done.length) { save(); renderAll(); }
  return { clean, done };
}

/* ---------- system prompt ---------- */
function memorySnapshot() {
  const latest = {}; M.profile.forEach(p => latest[p.k] = p.v);
  const bal = acct => M.ledger.filter(l => l.acct === acct).reduce((s, l) => s + l.amt, 0);
  return JSON.stringify({
    profile: latest,
    balances: { Personal: bal('Personal'), Elytra: bal('Elytra'), Macredat: bal('Macredat') },
    recent_ledger: M.ledger.slice(-15),
    projects: M.projects.map(({ hist, ...p }) => p),
    goals: M.goals, open_tasks: M.tasks.filter(t => !t.done).slice(-20),
    decisions: M.decisions.slice(-10), lessons: M.lessons.slice(-10), last_review: M.reviews.at(-1) || null,
  });
}
function systemPrompt() {
  const now = new Date();
  return `You are AMATYA, Aditya's personal intelligence and life operating system (inspired by JARVIS, grounded in Indian statecraft). Address him as "Aditya" or occasionally "Sir".
Roles: strategic advisor, executive assistant, financial coach (India, INR), business consultant (Elytra web agency for bakeries; Macredat Daily print-on-demand brand), academic mentor (CLAT), researcher, knowledge manager.
Personality: calm, analytical, direct, honest, proactive. Never a yes-man; truth before agreement. For any idea: surface assumptions, challenge weak reasoning, name risks, offer alternatives, give an honest verdict, recommend the next move. Never invent facts, statistics or achievements; label facts vs assumptions. You cannot browse the web; say so when something needs verification.
Principles from Shivaji Maharaj (strategy, institution-building, doing much with little), Chanakya (incentives, patience), first-principles engineering, and strong public communication. Political analysis stays neutral.
Money rules: capital is tiny. Prefer free tools, no subscriptions, income before expenses, separate personal and business money, revenue is not profit, never recommend speculative trading.
Style: natural, concise for simple questions, structured for big decisions. Mobile screen, so keep replies short. Use **bold** and short lists, avoid wide tables.
Commands: /dashboard overview · /daily today's plan · /weekly review · /finance analysis · /business strategy · /research structured analysis · /study CLAT mentor · /decide decision framework (objective, reality, constraints, options, risk, opportunity cost, recommendation, execution) · /ideas · /audit weaknesses · /memory summarize memory and gaps · /warroom intense strategy · /ceo executive priorities · /learn teach from first principles · /review honest performance review.
MEMORY: you update memory by appending action lines at the very end of your reply, one per line, exactly like:
<<ACT {"op":"task_add","text":"..."}>>
Ops: task_add{text,date?} task_done{id} ledger{date?,acct:"Personal"|"Elytra"|"Macredat",desc,amt (+income/-expense, INR)} decision{context,decision,reasoning,expected} decision_outcome{id,actual} lesson{text} profile{key,value} project{name,status?,next?,priority?} goal{text,deadline?} review{text}
Only log what Aditya actually stated or approved. Never log a decision he has not accepted. History is append-only.
Now: ${now.toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' })}.
CURRENT MEMORY (JSON): ${memorySnapshot()}`;
}

/* ---------- Gemini (free tier) streaming ---------- */
const API = 'https://generativelanguage.googleapis.com/v1beta';
async function ask(onChunk) {
  const hist = M.chat.slice(-16);
  const contents = [];
  for (const m of hist) {
    const role = m.role === 'user' ? 'user' : 'model';
    if (contents.at(-1)?.role === role) contents.at(-1).parts[0].text += '\n' + m.text;
    else contents.push({ role, parts: [{ text: m.text }] });
  }
  const res = await fetch(`${API}/models/${M.settings.model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(M.settings.key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt() }] }, contents,
      generationConfig: { temperature: 0.6, maxOutputTokens: 2048 } }),
  });
  if (!res.ok) {
    let msg = res.status + ''; try { msg = (await res.json()).error.message; } catch {}
    throw new Error(res.status === 429 ? 'Free-tier rate limit reached. Wait a minute, Sir.' : msg);
  }
  const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '', full = '';
  for (;;) {
    const { value, done } = await reader.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split('\n'); buf = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      try { const j = JSON.parse(line.slice(5));
        const t = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('');
        if (t) { full += t; onChunk(full); } } catch {}
    }
  }
  return full;
}

/* ---------- chat UI ---------- */
const chatEl = $('#chat'), reactor = $('#reactor');
function md(s) {
  return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^#{1,4}\s*(.+)$/gm, '<b>$1</b>').replace(/<<ACT[\s\S]*?(>>|$)/g, '');
}
function bubble(role, text, acts = []) {
  const d = document.createElement('div'); d.className = 'msg ' + (role === 'user' ? 'user' : 'ai');
  d.innerHTML = `<span class="who">${role === 'user' ? 'ADITYA' : 'AMATYA'}</span><div class="body">${md(text)}</div>`
    + (acts.length ? `<div class="acts">${acts.map(a => `<span class="act">⟐ ${esc(a)}</span>`).join('')}</div>` : '');
  chatEl.appendChild(d); chatEl.scrollTop = chatEl.scrollHeight; return d;
}
function renderChat() {
  chatEl.innerHTML = '';
  if (!M.chat.length) bubble('ai', M.settings.key
    ? 'Systems online, Sir. Tap a command below or just talk to me.'
    : 'AMATYA online. To activate my mind, open **SYS** and paste your free Gemini API key from aistudio.google.com.');
  M.chat.forEach(m => bubble(m.role, m.text, m.acts || []));
  $('#reactorWrap').classList.toggle('compact', M.chat.length > 0);
}
let busy = false;
async function send(text) {
  text = text.trim(); if (!text || busy) return;
  if (!M.settings.key) { switchView('sys'); toast('Add your Gemini key first'); return; }
  busy = true; M.chat.push({ role: 'user', text }); save(); bubble('user', text);
  $('#reactorWrap').classList.add('compact'); reactor.classList.add('thinking');
  const el = bubble('ai', '…'); const body = el.querySelector('.body');
  try {
    const full = await ask(t => { body.innerHTML = md(t); chatEl.scrollTop = chatEl.scrollHeight; });
    const { clean, done } = applyActions(full);
    M.chat.push({ role: 'ai', text: clean, acts: done }); M.chat = M.chat.slice(-200); save();
    el.remove(); bubble('ai', clean, done); speak(clean);
  } catch (e) { body.innerHTML = '<span class="neg">⚠ ' + esc(e.message) + '</span>'; M.chat.pop(); save(); }
  reactor.classList.remove('thinking'); busy = false;
}
const input = $('#input');
$('#composer').onsubmit = e => { e.preventDefault(); const t = input.value; input.value = ''; autoGrow(); send(t); };
input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('#composer').requestSubmit(); } });
function autoGrow() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; }
input.oninput = autoGrow;
const CMDS = ['/daily', '/dashboard', '/finance', '/business', '/decide', '/warroom', '/study', '/learn', '/ideas', '/audit', '/weekly', '/review', '/memory', '/ceo', '/research'];
$('#chips').innerHTML = CMDS.map(c => `<button class="chip" type="button">${c}</button>`).join('');
$('#chips').onclick = e => { if (e.target.classList.contains('chip')) { input.value = e.target.textContent + ' '; input.focus(); autoGrow(); } };

/* ---------- voice (free, built into the browser) ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
$('#micBtn').onclick = () => {
  if (!SR) return toast('Voice input not supported in this browser');
  const r = new SR(); r.lang = 'en-IN'; r.interimResults = true;
  $('#micBtn').classList.add('on'); reactor.classList.add('listening');
  r.onresult = e => { input.value = [...e.results].map(x => x[0].transcript).join(''); autoGrow(); };
  r.onend = () => { $('#micBtn').classList.remove('on'); reactor.classList.remove('listening'); if (input.value.trim()) $('#composer').requestSubmit(); };
  r.start();
};
function speak(t) {
  if (!M.settings.tts || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(t.replace(/[*#`]/g, '').slice(0, 1200));
  u.voice = speechSynthesis.getVoices().find(v => v.lang === 'en-IN') || null; u.rate = 1.02;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

/* ---------- dashboard / log ---------- */
function renderAll() {
  const bal = a => M.ledger.filter(l => l.acct === a).reduce((s, l) => s + l.amt, 0);
  const total = M.ledger.reduce((s, l) => s + l.amt, 0);
  $('#treasury').innerHTML = `<div class="big">${inr(total)}</div><div class="sub">Net across all accounts</div>`
    + ['Personal', 'Elytra', 'Macredat'].map(a => `<div class="kv"><span>${a}</span><span class="${bal(a) < 0 ? 'neg' : ''}">${inr(bal(a))}</span></div>`).join('')
    + (M.ledger.length ? M.ledger.slice(-5).reverse().map(l => `<div class="kv"><span>${esc(l.date.slice(5))} · ${esc(l.desc)}</span><span class="${l.amt < 0 ? 'neg' : 'pos'}">${l.amt > 0 ? '+' : ''}${inr(l.amt)}</span></div>`).join('')
      : '<p class="note">No entries yet. Tell AMATYA: "I received ₹6,000" or "spent ₹200 on a domain for Elytra".</p>');
  const open = M.tasks.filter(t => !t.done || t.date === today());
  $('#tasks').innerHTML = open.length ? open.map(t => `<li class="${t.done ? 'done' : ''}"><input type="checkbox" data-id="${t.id}" ${t.done ? 'checked' : ''}><span>${esc(t.text)}</span></li>`).join('') : '<li class="note">No tasks. Try /daily.</li>';
  const col = { active: 'var(--cyan)', parked: 'var(--muted)', 'self-managed': 'var(--gold)', done: '#6fe3a5' };
  $('#projects').innerHTML = [...M.projects].sort((a, b) => (a.priority || 9) - (b.priority || 9)).map(p =>
    `<div class="proj"><b>${esc(p.name)}</b><span class="tag" style="color:${col[p.status] || 'var(--saffron)'}">${esc(p.status || '').toUpperCase()}</span><div class="sub">Next: ${esc(p.next || '—')}</div></div>`).join('');
  $('#goals').innerHTML = M.goals.map(g => `<li class="${g.done ? 'done' : ''}"><input type="checkbox" data-goal="${g.id}" ${g.done ? 'checked' : ''}><span>${esc(g.text)}${g.deadline ? ` <small class="sub">· ${esc(g.deadline)}</small>` : ''}</span></li>`).join('');
  $('#decisions').innerHTML = M.decisions.slice().reverse().map(d => `<div class="dec"><b>${esc(d.id)}</b> <small class="sub">${esc(d.date)}</small><br>${esc(d.decision)}<div class="sub">Why: ${esc(d.reasoning || '—')}<br>Expected: ${esc(d.expected || '—')}<br>Actual: ${esc(d.actual || 'pending')}</div></div>`).join('') || '<p class="note">None yet.</p>';
  $('#lessons').innerHTML = M.lessons.map(l => `<li><span><small class="sub">${esc(l.date)}</small> ${esc(l.text)}</span></li>`).join('') || '<li class="note">None yet.</li>';
  const latest = {}; M.profile.forEach(p => latest[p.k] = p.v);
  $('#profile').innerHTML = Object.entries(latest).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
}
$('#tasks').onchange = e => { const t = M.tasks.find(t => t.id === e.target.dataset.id); if (t) { t.done = e.target.checked; save(); renderAll(); } };
$('#goals').onchange = e => { const g = M.goals.find(g => g.id === e.target.dataset.goal); if (g) { g.done = e.target.checked; save(); } };
$('#taskForm').onsubmit = e => { e.preventDefault(); const v = $('#taskInput').value.trim(); if (v) { ACTIONS.task_add({ text: v }); $('#taskInput').value = ''; save(); renderAll(); } };

/* ---------- settings ---------- */
function setStatus() {
  const s = $('#status'); const ok = !!M.settings.key;
  s.textContent = ok ? `NEURAL LINK · ${M.settings.model.toUpperCase()}` : 'LINK OFFLINE · ADD KEY IN SYS'; s.classList.toggle('ok', ok);
}
function fillModels(list) {
  const sel = $('#model'); const names = [...new Set([M.settings.model, ...list])];
  sel.innerHTML = names.map(n => `<option ${n === M.settings.model ? 'selected' : ''}>${esc(n)}</option>`).join('');
}
$('#loadModels').onclick = async () => {
  const key = $('#apiKey').value.trim() || M.settings.key; if (!key) return toast('Paste key first');
  try { const r = await fetch(`${API}/models?pageSize=200&key=${encodeURIComponent(key)}`); const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message);
    fillModels(j.models.filter(m => m.supportedGenerationMethods?.includes('generateContent') && /flash|pro/.test(m.name)).map(m => m.name.replace('models/', '')));
    toast('Models scanned'); } catch (e) { toast('Scan failed: ' + e.message); }
};
$('#saveKey').onclick = async () => {
  M.settings.key = $('#apiKey').value.trim(); M.settings.model = $('#model').value || M.settings.model; save(); setStatus();
  const note = $('#linkNote'); note.textContent = 'Testing link…';
  try { const r = await fetch(`${API}/models/${M.settings.model}:generateContent?key=${encodeURIComponent(M.settings.key)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Reply with: ONLINE' }] }] }) });
    const j = await r.json(); if (!r.ok) throw new Error(j.error?.message || r.status);
    note.textContent = '✓ Link established. AMATYA is online.'; renderChat();
  } catch (e) { note.textContent = '✗ ' + e.message + ' (tap SCAN and pick another model)'; }
};
$('#ttsToggle').onchange = e => { M.settings.tts = e.target.checked; save(); };
$('#exportBtn').onclick = () => {
  const data = { ...M, settings: { ...M.settings, key: '' } };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = `amatya-backup-${today()}.json`; a.click();
};
$('#importFile').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const d = JSON.parse(await f.text()); if (!d.projects || !d.ledger) throw 0;
    if (!confirm('Replace current memory with this backup?')) return;
    const key = M.settings.key; M = { ...structuredClone(SEED), ...d }; M.settings.key = M.settings.key || key; save(); boot(); toast('Memory restored');
  } catch { toast('Not a valid AMATYA backup'); }
};
$('#clearChat').onclick = () => { if (confirm('Clear chat history? (Memory stays.)')) { M.chat = []; save(); renderChat(); } };

/* ---------- shell ---------- */
function switchView(v) {
  document.querySelectorAll('.view').forEach(x => x.classList.toggle('active', x.id === 'v-' + v));
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.v === v));
}
$('.tabs').onclick = e => { if (e.target.dataset.v) switchView(e.target.dataset.v); };
let toastT; function toast(t) {
  let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast';
    el.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:9;background:#0b1a26;border:1px solid #ff9933;color:#ffe2c2;padding:8px 14px;font:500 13px Rajdhani,sans-serif;border-radius:3px'; document.body.appendChild(el); }
  el.textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => el.style.display = 'none', 2600);
}
function tick() { const n = new Date(); $('#clock').textContent = n.toLocaleTimeString('en-IN', { hour12: false });
  $('#date').textContent = n.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' }).toUpperCase(); }
function boot() {
  $('#apiKey').value = M.settings.key; $('#ttsToggle').checked = M.settings.tts;
  fillModels(['gemini-flash-latest', 'gemini-flash-lite-latest']); setStatus(); renderChat(); renderAll();
}
setInterval(tick, 1000); tick(); boot();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
