// Pedir algo a los papás (PED‑1, también Comida para el menú) y Mis pedidos (PED‑2).
import { t, esc, ic, li, avatar, fmtDate, fmtTime, today, addDays, tsMillis, toast, nameOf } from '../ui.js';
import { state, createRequest, editRequest, cancelRequest, acceptProposal } from '../data.js';

const KINDS = ['super', 'permission', 'ride', 'meal'];
const kindLabel = k => t({ super: 'req_kind_super', ride: 'req_kind_ride', meal: 'req_kind_meal', move: 'req_kind_move' }[k] || 'req_kind_permission');

/** PED‑1. [kind] del enlace (super, permiso, comida); [editing] = pedido a cambiar. */
export function renderAsk(root, kindParam, editing = null, preset = {}) {
  let kind = editing?.kind || ({ permiso: 'permission', comida: 'meal', ride: 'ride' }[kindParam] || kindParam || 'super');
  if (!KINDS.includes(kind)) kind = 'super';
  const adults = state.members.filter(m => m.role === 'admin' && !m.removed);
  const v = editing || preset;
  const draw = () => {
    // 3.0.0 · PED · Pedir algo como el mockup: tipos en cuadros, datos en una tarjeta blanca y botón azul
    const icons = { super: 'super', permission: 'check', ride: 'trips', meal: 'menu' };
    root.innerHTML = `<main class="screen app kidform">
      <div class="kf-top"><a class="kf-back back" href="#/inicio" aria-label="${esc(t('back'))}">${li('back', 20)}</a><h1>${esc(editing ? t('req_edit_title') : t('req_ask_title'))}</h1></div>
      ${editing ? '' : `<div class="kf-kinds" id="kind">${KINDS.map(k => `<button data-k="${k}" class="${k === kind ? 'on' : ''}">${li(icons[k], 22)}<span>${esc(k === 'meal' ? t('req_kind_meal_short') : kindLabel(k))}</span></button>`).join('')}</div>`}
      <section class="kf-card">
      ${kind === 'super' ? `
        <label class="kf-l">${esc(t('req_super_what'))}<textarea class="kf-in" id="items" rows="3" placeholder="${esc(t('req_super_placeholder'))}">${esc(v.items || '')}</textarea></label>
        <label class="urg-toggle"><span class="urg-ico"><svg class="li" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 2 4 14h7l-1 8 9-12h-7z"/></svg></span><span class="urg-txt"><b>${esc(t('shop_urgent'))}</b><small>${esc(t('req_super_urgent_sub'))}</small></span><input type="checkbox" id="urgent" role="switch" ${v.urgent ? 'checked' : ''}></label>` : `
        <label class="kf-l">${esc(kind === 'ride' ? t('req_where') : kind === 'meal' ? t('req_meal_what') : t('req_permission_what'))}<input class="kf-in" id="title" maxlength="80" value="${esc(v.title || '')}"></label>
        <div class="two">
          <label class="kf-l">${esc(t('req_day'))}<input class="kf-in" type="date" id="date" value="${esc(v.date || (kind === 'meal' ? addDays(today(), 1) : today()))}" min="${today()}"></label>
          ${kind === 'meal' ? '' : `<label class="kf-l">${esc(t('req_time'))}<input class="kf-in" type="time" id="time" value="${esc(v.time || '16:00')}"></label>`}
        </div>
        ${kind === 'ride' ? `
          <label class="kf-check"><input type="checkbox" id="ret" ${v.needReturn ? 'checked' : ''}><span>${esc(t('req_need_return'))}</span><input class="kf-time" type="time" id="end" value="${esc(v.endTime || '19:00')}" ${v.needReturn ? '' : 'hidden'}></label>` : ''}
        ${kind === 'permission' ? `<label class="kf-l">${esc(t('req_until_time'))} · ${esc(t('req_optional'))}<input class="kf-in" type="time" id="end" value="${esc(v.endTime || '')}"></label>` : ''}`}
        <label class="kf-l">${esc(t('req_why_optional'))}<input class="kf-in kf-light" id="note" maxlength="140" value="${esc(v.note || '')}"></label>
      </section>
      <div class="kf-l">${esc(t('req_ask_who'))}</div>
      <div class="kf-who" id="who">${adults.map(m => `<button data-v="${esc(m.id)}" class="${v.askTo === m.id ? 'on' : ''}">${esc(m.name)}</button>`).join('')}
        <button data-v="" class="${!v.askTo ? 'on' : ''}">${esc(t('req_anyone'))}</button></div>
      <div class="spacer"></div>
      <button class="kf-send" id="send">${esc(editing ? t('req_send_changes') : t('req_send_request'))}</button>
      <p class="kf-note">${esc(t('req_parents_get_it'))}</p>
    </main>`;
    root.querySelectorAll('#kind button').forEach(b => b.onclick = () => { kind = b.dataset.k; draw(); });
    root.querySelectorAll('#who button').forEach(b => b.onclick = () => { root.querySelectorAll('#who button').forEach(x => x.classList.remove('on')); b.classList.add('on'); });
    const ret = root.querySelector('#ret');
    if (ret) ret.onchange = () => { root.querySelector('#end').hidden = !ret.checked; };
    root.querySelector('#send').onclick = async e => {
      const val = id => root.querySelector('#' + id)?.value?.trim() ?? '';
      const fields = {
        kind, title: kind === 'super' ? '' : val('title'), items: kind === 'super' ? val('items') : '',
        date: kind === 'super' ? null : val('date') || null,
        time: kind === 'super' || kind === 'meal' ? null : val('time') || null,
        endTime: kind === 'ride' ? (ret?.checked ? val('end') || null : null) : kind === 'permission' ? val('end') || null : null,
        needReturn: kind === 'ride' && !!ret?.checked,
        note: val('note'), askTo: root.querySelector('#who button.on')?.dataset.v || '',
        meal: kind === 'meal' ? 'dinner' : null,
        urgent: kind === 'super' && !!root.querySelector('#urgent')?.checked,
      };
      if (kind === 'super' ? !fields.items : !fields.title) return root.querySelector(kind === 'super' ? '#items' : '#title').focus();
      e.target.disabled = true;
      try {
        if (editing) await editRequest(editing.id, fields);
        else await createRequest(fields);
        toast(t('web_request_sent'));
        location.hash = '#/pedidos';
      } catch { e.target.disabled = false; toast(t('error_generic')); }
    };
  };
  draw();
}

function requestCard(r) {
  const parts = [];
  if (r.date) parts.push(fmtDate(r.date, { weekday: 'short', day: 'numeric', month: 'short' }));
  if (r.time) parts.push(fmtTime(r.time));
  if (r.endTime) parts.push(r.kind === 'ride' ? t('req_return_at', fmtTime(r.endTime)) : t('req_until', fmtTime(r.endTime)));
  const what = r.kind === 'super' ? r.items : r.title;
  const answeredBy = r.answeredBy ? nameOf(state.members, r.answeredBy) : '';
  let status = '', body = '', actions = '';
  const expired = r.status === 'waiting' && r.date && r.date < today();
  if (r.status === 'waiting') {
    status = `<span class="pl wait">${esc(expired ? t('req_expired') : t('req_waiting'))}</span>`;
    body = `<small>${esc(r.askTo ? t('req_asked_to', nameOf(state.members, r.askTo)) : t('req_asked_anyone'))}</small>`;
    actions = `<div class="two mt8"><button class="btn tonal sm" data-edit="${esc(r.id)}">${esc(t('req_edit'))}</button><button class="btn text sm" data-cancel="${esc(r.id)}">${esc(t('req_cancel'))}</button></div>`;
  } else if (r.status === 'approved') {
    status = `<span class="pl ok">${esc(t('req_status_approved'))}</span>`;
    body = r.message ? `<small><b>${esc(answeredBy)}:</b> ${esc(r.message)}</small>` : '';
    if (r.kind !== 'super' && r.date && r.date >= today()) actions = `<button class="btn text sm mt8" data-cancel="${esc(r.id)}">${esc(t('req_cancel_this'))}</button>`;
  } else if (r.status === 'declined') {
    status = `<span class="pl mut">${esc(t('req_not_now'))}</span>`;
    const msg = r.message || r.reason;
    body = msg ? `<small><b>${esc(answeredBy)}:</b> ${esc(msg)}</small>` : '';
    if (r.proposedDate) {
      const when = [fmtDate(r.proposedDate, { weekday: 'short', day: 'numeric', month: 'short' }), r.proposedTime ? fmtTime(r.proposedTime) : ''].filter(Boolean).join(' · ');
      body += `<small class="prop">${esc(t('req_how_about', when))}</small>`;
      actions = `<button class="btn primary sm block mt8" data-accept="${esc(r.id)}">${esc(t('req_accept_day', when))}</button>
        <div class="two mt8"><button class="btn tonal sm" data-edit="${esc(r.id)}">${esc(t('req_edit'))}</button><button class="btn text sm" data-cancel="${esc(r.id)}">${esc(t('req_cancel'))}</button></div>`;
    }
  } else if (r.status === 'accepted') {
    status = `<span class="pl ok">${esc(t('req_status_accepted'))}</span>`;
    actions = `<button class="btn text sm mt8" data-cancel="${esc(r.id)}">${esc(t('req_cancel_this'))}</button>`;
  } else if (r.status === 'cancelled') {
    status = `<span class="pl mut">${esc(t('req_status_cancelled'))}</span>`;
  }
  return `<div class="req card"><div class="rh"><span class="tag">${esc(kindLabel(r.kind))}</span>${status}</div>
    <div class="tt">${esc(what)}</div>${parts.length ? `<small>${esc(parts.join(' · '))}</small>` : ''}${body}${actions}</div>`;
}

export function renderRequests(root) {
  const list = state.requests.filter(r => r.kind !== 'move');
  const open = list.filter(r => r.status === 'waiting' || (r.status === 'declined' && r.proposedDate));
  const rest = list.filter(r => !open.includes(r)).slice(0, 20);
  root.innerHTML = `<main class="screen app">
    <div class="top"><a class="back" href="#/inicio" aria-label="${esc(t('back'))}">←</a><h1 class="title" style="flex:1">${esc(t('kid_my_requests'))}</h1><a class="btn text" href="#/pedir/super">${esc(t('req_new_short'))}</a></div>
    ${!list.length ? `<p class="empty mt24">${esc(t('req_none'))}</p>` : ''}
    ${open.length ? `<div class="lbl">${esc(t('req_waiting'))}</div>${open.map(requestCard).join('')}` : ''}
    ${rest.length ? `<div class="lbl">${esc(t('req_answered'))}</div>${rest.map(requestCard).join('')}` : ''}
  </main>`;
  root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => { location.hash = `#/pedido/${b.dataset.edit}`; });
  root.querySelectorAll('[data-accept]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { await acceptProposal(b.dataset.accept); } catch { b.disabled = false; toast(t('error_generic')); }
  });
  root.querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => {
    const r = state.requests.find(x => x.id === b.dataset.cancel);
    if (!confirm(`${t('req_cancel_title')}\n\n${r.status === 'approved' || r.status === 'accepted' ? t('req_cancel_approved_text') : t('req_cancel_text')}`)) return;
    try { await cancelRequest(r.id); } catch { toast(t('error_generic')); }
  });
}

export function renderEditRequest(root, id) {
  const r = state.requests.find(x => x.id === id);
  if (!r) { root.innerHTML = '<main class="screen app" data-wait><div class="spin center-spin"></div></main>'; return; }
  renderAsk(root, r.kind, r);
}
