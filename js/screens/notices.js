// Campana del hijo: sus avisos, con "Ya voy" en los recordatorios de los papás (TAR‑11).
import { t, esc, ic, fmtDate, fmtTime, tsMillis, toast } from '../ui.js';
import { state, markNoticesRead, nudgeAck, deleteNotice } from '../data.js';

const kindName = k => t({ super: 'req_kind_super', ride: 'req_kind_ride', move: 'req_kind_move', meal: 'req_kind_meal' }[k] || 'req_kind_permission');
const dt = (day, time) => [day ? fmtDate(day, { weekday: 'short', day: 'numeric', month: 'short' }) : '', time ? fmtTime(time) : ''].filter(Boolean).join(' · ');

/** Título y texto de un aviso, igual que NoticeText de Android. */
export function noticeText(n) {
  const a = i => (n.args || [])[i] ?? '';
  switch (n.key) {
    case 'assigned': return [t('push_assigned', a(0)), a(1)];
    case 'assigned_wall': return [t('push_assigned_wall'), a(1)];
    case 'task_done': { const p = Number(a(2)) || 0; return [t('notice_task_done', a(0)), p > 0 ? t('notice_task_done_points', a(1), p) : a(1)]; }
    case 'help': return [t('help_asks', a(0)), a(1)];
    case 'appt_new': return [t('push_appt_new', a(0)), dt(a(1), a(2))];
    case 'appt_changed': return [t('push_appt_changed', a(0)), dt(a(1), a(2))];
    case 'appt_note': return [t('push_appt_note', a(0)), t('push_appt_note_text')];
    case 'shop_urgent': return [t('push_shop_urgent', a(1)), t('push_shop_urgent_text', a(0))];
    case 'appt_pending': return [t('push_appt_pending', a(0)), a(1)];
    case 'appt_pending_wall': return [t('push_appt_pending_wall'), a(1)];
    case 'request': return [t('push_request', a(0)), [kindName(a(1)), a(2)].filter(Boolean).join(' · ')];
    case 'request_edited': return [t('push_request_edited', a(0)), [kindName(a(1)), a(2)].filter(Boolean).join(' · ')];
    case 'request_cancelled': return [t('push_request_cancelled', a(0)), [kindName(a(1)), a(2)].filter(Boolean).join(' · ')];
    case 'trip': return [t('push_trip', a(0)), a(1)];
    case 'goal_reached': return [t('notices_goal_reached', a(0), a(1)), t('push_goal_reached_text')];
    case 'nudge': return [t('push_nudge', a(0), a(1)), a(2) ? `«${a(2)}»` : ''];
    case 'nudge_ack': return [t('push_nudge_ack', a(0)), a(1)];
    case 'exp_due': return [t('push_exp_due', [a(0), a(1)].filter(Boolean).join(' · ')), t('push_exp_due_text', dt(a(2), ''))];
    default: return [n.title || '', n.text || ''];
  }
}

export function noticeHref(n) {
  switch (n.refType || (n.kind === 'answer' ? 'request' : '')) {
    case 'task': return n.refId ? `#/tarea/${n.refId}` : '#/tareas';
    case 'appt': return n.refId ? `#/cita/${n.refId}/${n.refDate || ''}` : '#/calendario';
    case 'apptnote': return n.refId ? `#/cita/${n.refId}/${n.refDate || ''}/nota` : '#/calendario';
    case 'trip': return n.refId ? `#/viaje/${n.refId}` : '#/viajes';
    case 'request': return '#/pedidos';
    case 'shopping': return '#/super';
    default:
      if (n.kind === 'assigned' || n.kind === 'help' || n.kind === 'nudge') return n.refId ? `#/tarea/${n.refId}` : '#/tareas';
      if (n.kind === 'answer') return '#/pedidos';
      return '';
  }
}

const ICON = { assigned: 'memo', nudge: 'bell', help: 'raise_hand', appt: 'calendar', trip: 'plane', answer: 'speech', goal: 'trophy', info: 'bulb', expiry: 'hourglass', med: 'pill' };

function ago(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 60) return t('ago_min', Math.max(1, m));
  const h = Math.round(m / 60);
  if (h < 24) return t('ago_hours', h);
  return fmtDate(new Date(ms).toISOString().slice(0, 10), { day: 'numeric', month: 'short' });
}

export function renderNotices(root) {
  const list = state.notices;
  const unread = list.filter(n => !n.read).map(n => n.id);
  root.innerHTML = `<main class="screen app">
    <div class="top"><a class="back" href="#/inicio" aria-label="${esc(t('back'))}">←</a><h1 class="title" style="flex:1">${esc(t('notices_title'))}</h1></div>
    ${!state.noticesLoaded ? '<div class="spin center-spin"></div>' : !list.length ? `<p class="empty mt24">${esc(t('notices_empty_kid'))}</p>` : `
    <div class="card list mt16">${list.map(n => {
      const [title, text] = noticeText(n);
      const href = noticeHref(n);
      const ack = n.key === 'nudge' && !n.answered;
      return `<div class="notice ${n.read ? '' : 'unread'}" data-id="${esc(n.id)}">
        <span class="ico">${ic(ICON[n.kind] || 'bell', 20)}</span>
        <a class="n" ${href ? `href="${esc(href)}"` : ''}><span class="tt">${esc(title)}</span>${text ? `<small>${esc(text)}</small>` : ''}<small class="when">${esc(ago(tsMillis(n.createdAt) || Date.now()))}</small></a>
        ${ack ? `<button class="btn primary sm" data-ack="${esc(n.id)}">${esc(t('nudge_ack'))}</button>` : `<button class="x" data-del="${esc(n.id)}" aria-label="${esc(t('subtask_delete'))}">×</button>`}
      </div>`;
    }).join('')}</div>`}
  </main>`;
  // Al abrir la campana se marcan como leídos (los "Ya voy" siguen visibles hasta contestarlos).
  setTimeout(() => markNoticesRead(unread), 1500);
  root.querySelectorAll('[data-ack]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const n = state.notices.find(x => x.id === b.dataset.ack);
    try { await nudgeAck(n); toast(t('web_ack_sent')); } catch { b.disabled = false; toast(t('error_generic')); }
  });
  root.querySelectorAll('[data-del]').forEach(b => b.onclick = () => deleteNotice(b.dataset.del));
}
