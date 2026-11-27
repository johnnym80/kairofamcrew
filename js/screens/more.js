// Menú (MEN‑4), Mi salud (SAL‑9), Mis vencimientos (VEN‑4) y Viajes (VIA‑1, VIA‑2, VIA‑4) del hijo.
import { t, tp, esc, ic, avatar, fmtDate, fmtTime, timeParts, today, addDays, weekStart, daysBetween, nameOf, toast, sheet } from '../ui.js';
import { state } from '../data.js';
import { firebase } from '../firebase.js';
import { nextAppts } from '../logic.js';

const back = (href = '#/inicio') => `<a class="back" href="${href}" aria-label="${esc(t('back'))}">←</a>`;

// Escuchas que solo viven mientras la pantalla está abierta.
let screenUnsubs = [];
export function stopScreen() { screenUnsubs.forEach(u => { try { u(); } catch {} }); screenUnsubs = []; }
async function listen(build, cb) {
  const { db, fs } = await firebase();
  screenUnsubs.push(fs.onSnapshot(build(db, fs), cb, () => cb(null)));
}

// ---------- Menú de la semana (MEN‑4) ----------

let menuWeek = null;
export function renderMenu(root) {
  menuWeek ||= weekStart();
  const days = [...Array(7)].map((_, i) => addDays(menuWeek, i));
  const mine = state.requests.filter(r => r.kind === 'meal' && r.status !== 'cancelled');
  const rows = days.map(d => {
    const meals = state.menu[d]?.meals || {};
    const dinner = meals.dinner;
    const other = ['breakfast', 'lunch'].filter(k => meals[k]).map(k => meals[k]);
    const req = mine.find(r => r.date === d && (r.status === 'waiting' || r.status === 'declined'));
    let title = dinner?.title || '', sub = '';
    let tag = '';
    if (dinner) {
      if (dinner.requestBy === state.me.id) { sub = t('menu_your_request'); tag = '<span class="pl ok">✓</span>'; }
      else if (dinner.cookId) sub = `${t('menu_today_cooks')} ${nameOf(state.members, dinner.cookId)}`;
      if (dinner.note) sub = [sub, dinner.note].filter(Boolean).join(' · ');
    } else if (req) {
      title = req.title; sub = t('menu_your_request_waiting'); tag = `<span class="pl wait">${esc(t('menu_waiting_tag'))}</span>`;
    }
    return `<div class="mday ${d === today() ? 'today' : ''}"><div class="dd"><small>${esc(fmtDate(d, { weekday: 'short' }).replace('.', ''))}</small><b>${Number(d.slice(8))}</b></div>
      <div class="n">${other.map(m => `<small class="muted">${esc(m.title)}</small>`).join('')}<span class="tt">${esc(title || '—')}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</div>${tag}</div>`;
  }).join('');
  const range = `${fmtDate(days[0], { day: 'numeric' })} – ${fmtDate(days[6], { day: 'numeric', month: 'long' })}`;
  root.innerHTML = `<main class="screen app">
    <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('menu_week_title'))}</h1></div>
    <div class="weeknav"><button id="prev" aria-label="‹">‹</button><b>${esc(range)}</b><button id="next" aria-label="›">›</button></div>
    <div class="card list">${rows}</div>
    <a class="btn tonal block mt16" href="#/pedir/comida">${esc(t('menu_ask_meal'))}</a>
    <p class="foot">${esc(t('menu_kid_note'))}</p>
  </main>`;
  root.querySelector('#prev').onclick = () => { menuWeek = addDays(menuWeek, -7); renderMenu(root); };
  root.querySelector('#next').onclick = () => { menuWeek = addDays(menuWeek, 7); renderMenu(root); };
}

// ---------- Mi salud (SAL‑9) ----------

let health = null;
export function renderHealth(root) {
  const me = state.me.id;
  const draw = () => {
    const h = health || {};
    const d = today();
    const meds = (h.meds || []).filter(m => !m.stopped && m.start <= d && (!m.end || m.end >= d));
    const doses = h.doses || [];
    const medRows = meds.flatMap(m => (m.asNeeded ? [] : (m.times || [])).map(time => ({ m, time }))).sort((a, b) => a.time.localeCompare(b.time)).map(({ m, time }) => {
      const given = doses.find(x => x.medId === m.id && x.date === d && x.time === time);
      const [hh, ap] = timeParts(time);
      const by = given ? state.members.find(x => x.id === given.givenBy) : null;
      return `<div class="appt"><div class="time"><b>${esc(hh)}</b><small>${esc(ap)}</small></div><div class="info"><div class="t">${esc(m.name)}</div>
        <div class="s">${esc(given ? t('health_mine_given', by?.name || '') : t('health_mine_pending'))}</div></div>${given ? '<span class="pl ok">✓</span>' : ''}</div>`;
    }).join('');
    const card = h.card || {};
    const allergies = card.allergies || [];
    const contacts = card.contacts || [];
    const next = nextAppts(state.appts.filter(a => a.type === 'doctor' || a.health), me, 120, 1)[0];
    root.innerHTML = `<main class="screen app">
      <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('access_my_health'))}</h1></div>
      <p class="sub">${esc(t('health_mine_sub'))}</p>
      ${!health ? '<div class="spin center-spin"></div>' : `
      ${medRows ? `<div class="lbl">${esc(t('health_mine_meds'))}</div><div class="card list">${medRows}</div>` : ''}
      ${allergies.length || contacts.length || card.bloodType ? `<div class="lbl">${esc(t('health_mine_if'))}</div><div class="card">
        ${allergies.length ? `<small class="muted">${esc(t('health_mine_allergic'))}</small><div class="tags">${allergies.map(a => `<span class="tag ${a.severe ? 'bad' : ''}">${esc(a.name)}</span>`).join('')}</div>` : ''}
        ${card.bloodType ? `<p class="mt8"><small class="muted">${esc(t('health_blood'))}</small> <b>${esc(card.bloodType)}</b></p>` : ''}
        ${contacts.map(c => { const m = c.memberId && state.members.find(x => x.id === c.memberId); return `<div class="who mt8">${m ? avatar(m, 30) : `<span class="av" style="background:#5b6b6b">${esc((c.name || '?')[0])}</span>`}<div class="n">${esc(c.name)}<small>${esc(c.relation || t('health_emergency_contact'))}</small></div>${c.phone ? `<a class="btn tonal sm" href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(t('home_call'))}</a>` : ''}</div>`; }).join('')}
      </div>` : ''}
      ${next ? `<div class="lbl">${esc(t('health_mine_next'))}</div><a class="card row2" href="#/cita/${esc(next.id)}/${esc(next.on)}"><span class="info"><span class="t">${esc(next.title)}</span><small>${esc(fmtDate(next.on, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${esc(fmtTime(next.time))}</small></span></a>` : ''}
      ${!medRows && !allergies.length && !contacts.length && !next ? `<p class="empty mt24">${esc(t('web_health_empty'))}</p>` : ''}
      <p class="foot">${esc(t('web_health_kid_note'))}</p>`}
    </main>`;
  };
  health = null;
  draw();
  const parts = { card: null, meds: null, doses: null };
  const upd = () => { if (parts.card !== null && parts.meds !== null && parts.doses !== null) { health = { ...parts }; draw(); } };
  listen((db, fs) => fs.doc(db, 'families', state.fid, 'health', me), s => { parts.card = s?.exists() ? s.data() : {}; upd(); });
  listen((db, fs) => fs.query(fs.collection(db, 'families', state.fid, 'meds'), fs.where('memberId', '==', me)), s => { parts.meds = s ? s.docs.map(x => ({ id: x.id, ...x.data() })) : []; upd(); });
  listen((db, fs) => fs.query(fs.collection(db, 'families', state.fid, 'doses'), fs.where('memberId', '==', me)), s => { parts.doses = s ? s.docs.map(x => x.data()) : []; upd(); });
}

// ---------- Mis vencimientos (VEN‑4) ----------

export function renderExpiries(root) {
  let list = null;
  const draw = () => {
    root.innerHTML = `<main class="screen app">
      <div class="top">${back()}<h1 class="title" style="flex:1">${esc(t('access_my_expiries'))}</h1></div>
      <p class="sub">${esc(t('exp_mine_sub'))}</p>
      ${list === null ? '<div class="spin center-spin"></div>' : !list.length ? `<p class="empty mt24">${esc(t('exp_mine_empty'))}</p>` : `
      <div class="card list mt16">${list.map(e => {
        const days = daysBetween(today(), e.date);
        const renews = e.renewBy ? nameOf(state.members, e.renewBy) : '';
        const sub = [fmtDate(e.date, { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined }), renews ? t('web_renews', renews) : ''].filter(Boolean).join(' · ');
        const right = days < 0 ? `<span class="pl bad">${esc(t('web_expired'))}</span>` : days <= 60 ? `<span class="pl wait">${esc(tp('web_days_left', days))}</span>` : '';
        return `<div class="row2"><span class="info"><span class="t">${esc(e.title)}</span><small>${esc(sub)}</small></span>${right}</div>`;
      }).join('')}</div>`}
      <p class="foot">${esc(t('exp_mine_note'))}</p>
    </main>`;
  };
  draw();
  listen((db, fs) => fs.query(fs.collection(db, 'families', state.fid, 'expiries'), fs.where('memberId', '==', state.me.id)), s => {
    list = s ? s.docs.map(x => ({ id: x.id, ...x.data() })).filter(e => e.date && !e.archived).sort((a, b) => a.date.localeCompare(b.date)) : [];
    draw();
  });
}

// ---------- Viajes (VIA‑1, VIA‑2, VIA‑4) ----------

export function renderTrips(root) {
  const d = today();
  const me = state.me.id;
  const trips = state.trips.filter(x => !(x.people?.length) || x.people.includes(me));
  const coming = trips.filter(x => (x.end || x.start) >= d).sort((a, b) => a.start.localeCompare(b.start));
  const past = trips.filter(x => (x.end || x.start) < d).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 6);
  const nextTrip = coming.find(x => x.kind !== 'outing');
  const outings = coming.filter(x => x !== nextTrip);
  const range = x => x.end && x.end !== x.start ? `${fmtDate(x.start, { day: 'numeric', month: 'short' })} – ${fmtDate(x.end, { day: 'numeric', month: 'short' })}` : `${fmtDate(x.start, { weekday: 'short', day: 'numeric', month: 'short' })}${x.time ? ' · ' + fmtTime(x.time) : ''}`;
  const people = x => (x.people || []).map(id => state.members.find(m => m.id === id)).filter(Boolean);
  const row = x => `<a class="row2" href="#/viaje/${esc(x.id)}"><span class="ico">${ic(x.icon || (x.kind === 'outing' ? 'pin' : 'plane'), 20)}</span><span class="info"><span class="t">${esc(x.title)}</span><small>${esc(range(x))}</small></span><span class="stack">${people(x).map(m => avatar(m, 20)).join('')}</span></a>`;
  root.innerHTML = `<main class="screen app">
    <div class="top"><h1 class="title">${esc(t('trips_title'))}</h1></div>
    ${nextTrip ? `<div class="lbl">${esc(t('trips_next'))}<span>${esc(t('trip_in_days', Math.max(0, daysBetween(d, nextTrip.start))))}</span></div>
      <a class="trip card" href="#/viaje/${esc(nextTrip.id)}"><b>${ic(nextTrip.icon || 'beach', 24)} ${esc(nextTrip.title)}</b><small>${esc(range(nextTrip))}</small><small>${esc(t('kid_trip_sub'))}</small></a>` : ''}
    ${outings.length ? `<div class="lbl">${esc(t('trips_outings'))}</div><div class="card list">${outings.map(row).join('')}</div>` : ''}
    ${past.length ? `<div class="lbl">${esc(t('trips_past'))}</div><div class="card list">${past.map(row).join('')}</div>` : ''}
    ${!trips.length ? `<p class="empty mt24">${esc(t('trips_empty'))}</p>` : ''}
  </main>`;
}

let tripTab = 'itin';
export function renderTrip(root, id) {
  const trip = state.trips.find(x => x.id === id);
  if (!trip) { root.innerHTML = `<main class="screen app" data-wait><div class="top">${back('#/viajes')}</div><div class="spin center-spin"></div></main>`; return; }
  let itin = null, packing = null;
  const me = state.me.id;
  const draw = () => {
    const days = [];
    for (let d = trip.start; d <= (trip.end || trip.start); d = addDays(d, 1)) days.push(d);
    let body;
    if (tripTab === 'itin') {
      body = itin === null ? '<div class="spin center-spin"></div>' : days.map((d, i) => {
        const items = itin.filter(x => x.date === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
        const label = trip.dayLabels?.[d];
        return `<div class="lbl">${esc(t('itin_day_n', i + 1, fmtDate(d, { weekday: 'long', day: 'numeric' })))}${label ? `<span>${esc(label)}</span>` : ''}</div>
          <div class="card list">${items.length ? items.map(x => {
            const [hh, ap] = x.time ? timeParts(x.time) : ['', ''];
            const ppl = (x.people || []).map(pid => state.members.find(m => m.id === pid)).filter(Boolean);
            return `<div class="appt"><div class="time"><b>${esc(hh)}</b><small>${esc(ap)}</small></div><div class="info"><div class="t">${ic(x.icon || 'pin', 16)} ${esc(x.title)}</div>
              ${x.detail || x.code ? `<div class="s">${esc(x.detail)}${x.code ? ` · <b>${esc(x.code)}</b>` : ''}</div>` : ''}${x.note ? `<div class="s">${esc(x.note)}</div>` : ''}
              ${ppl.length ? `<div class="s">${ppl.map(m => avatar(m, 18)).join('')}</div>` : ''}</div></div>`;
          }).join('') : `<p class="empty">—</p>`}</div>`;
      }).join('');
    } else {
      if (packing === null) body = '<div class="spin center-spin"></div>';
      else {
        const mineL = packing.filter(p => p.owner === me && (!p.carrier || p.carrier === me));
        const others = packing.filter(p => (p.owner === '' || p.owner === me) && p.carrier && p.carrier !== me);
        const iCarry = packing.filter(p => p.carrier === me && p.owner !== me);
        const sections = {};
        mineL.forEach(p => { (sections[p.section || ''] ||= []).push(p); });
        const item = p => `<button class="trow ${p.done ? 'done' : ''}" data-pack="${esc(p.id)}"><span class="chk ${p.done ? 'on' : ''}">${p.done ? '✓' : ''}</span><span class="n"><span class="tt">${esc(p.name)}</span></span>${(p.qty || 1) > 1 ? `<span class="pl mut">×${p.qty}</span>` : ''}</button>`;
        body = `<div class="lbl">${esc(t('pack_your_bag', state.me.name))}<span>${esc(t('pack_n_of', mineL.filter(p => p.done).length, mineL.length))}</span></div>
          ${Object.entries(sections).map(([s, list]) => `${s ? `<small class="sec">${esc(s)}</small>` : ''}<div class="card list">${list.map(item).join('')}</div>`).join('') || `<p class="empty">—</p>`}
          ${iCarry.length ? `<div class="lbl">${esc(t('web_you_carry'))}</div><div class="card list">${iCarry.map(item).join('')}</div>` : ''}
          ${others.length ? `<div class="lbl">${esc(t('pack_others'))}</div><div class="card list">${others.map(p => {
            const c = state.members.find(m => m.id === p.carrier);
            return `<div class="who">${c ? avatar(c, 26) : ''}<div class="n">${esc(p.name)}<small>${esc(c ? (p.owner === '' ? t('pack_carried_by', c.name) : t('web_carried_by', c.name)) : t('pack_for_all'))}</small></div></div>`;
          }).join('')}</div>` : ''}
          <button class="btn tonal block mt16" id="addPack">${esc(t('pack_add_mine'))}</button>`;
      }
    }
    root.innerHTML = `<main class="screen app">
      <div class="top">${back('#/viajes')}<span class="muted small">${esc(trip.start > today() ? t('trip_in_days', daysBetween(today(), trip.start)) : '')}</span></div>
      <h1 class="title">${ic(trip.icon || 'plane', 26)} ${esc(trip.title)}</h1>
      <div class="chips" role="tablist"><button data-k="itin" class="${tripTab === 'itin' ? 'on' : ''}">${esc(t('trip_tab_itinerary'))}</button>${trip.packing !== false ? `<button data-k="pack" class="${tripTab === 'pack' ? 'on' : ''}">${esc(t('trip_tab_packing'))}</button>` : ''}</div>
      ${body}
    </main>`;
    root.querySelectorAll('.chips button').forEach(b => b.onclick = () => { tripTab = b.dataset.k; draw(); });
    root.querySelectorAll('[data-pack]').forEach(b => b.onclick = async () => {
      const p = packing.find(x => x.id === b.dataset.pack);
      const { db, fs } = await firebase();
      fs.updateDoc(fs.doc(db, 'families', state.fid, 'trips', trip.id, 'packing', p.id), { done: !p.done }).catch(() => toast(t('error_generic')));
    });
    root.querySelector('#addPack')?.addEventListener('click', () => {
      const { el, close } = sheet(`<div class="sh-top"><button class="btn text" id="x">${esc(t('cancel'))}</button><b>${esc(t('pack_add_mine'))}</b><button class="btn text" id="ok">${esc(t('save'))}</button></div>
        <label class="flabel">${esc(t('web_what'))}<input class="field" id="name" maxlength="60"></label>
        <label class="flabel">${esc(t('web_how_many'))}<input class="field" id="qty" type="number" min="1" value="1"></label>`);
      el.querySelector('#x').onclick = close;
      el.querySelector('#ok').onclick = async () => {
        const name = el.querySelector('#name').value.trim();
        if (!name) return;
        const { db, fs } = await firebase();
        fs.setDoc(fs.doc(fs.collection(db, 'families', state.fid, 'trips', trip.id, 'packing')), {
          name, qty: Math.max(1, Number(el.querySelector('#qty').value) || 1), section: '', owner: me, carrier: me, done: false, addedBy: me,
        }).catch(() => toast(t('error_generic')));
        close();
      };
      setTimeout(() => el.querySelector('#name').focus(), 50);
    });
  };
  draw();
  listen((db, fs) => fs.collection(db, 'families', state.fid, 'trips', id, 'itinerary'), s => { itin = s ? s.docs.map(x => ({ id: x.id, ...x.data() })) : []; draw(); });
  listen((db, fs) => fs.collection(db, 'families', state.fid, 'trips', id, 'packing'), s => { packing = s ? s.docs.map(x => ({ id: x.id, ...x.data() })) : []; draw(); });
}
