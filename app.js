(() => {
'use strict';
const KEY = 'myweek.events.v1';
const CATS = ['Пары','Учёба','С девушкой','Дорога','Созвон','Отдых','Подъём/быт'];
const QUIET = new Set(['Отдых','Подъём/быт']);
const MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const DAYS_FULL = ['Воскресенье','Понедельник','Вторник','Среда','Четверг','Пятница','Суббота'];
const DAYS_SHORT = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const WEEK14_MONDAY = '2026-11-30'; // «Неделя 14» — отсчёт номеров недель
const DAY_FROM = 5*60+40, DAY_TO = 22*60;
const TEMPLATE_MONDAY = '2026-11-30'; // обычная неделя: по ней автоматически заполняются следующие
const LAST_FILLED_MONDAY = '2026-12-07'; // дальше расписание повторяется само
const CLEARED_KEY = 'myweek.cleared.v1';

let events = load();
let selected = iso(new Date());
const $ = id => document.getElementById(id);

/* ---------- данные ---------- */
function clone(x){ return JSON.parse(JSON.stringify(x)); }
function load(){
  try{
    const raw = localStorage.getItem(KEY);
    if(raw){ const v = JSON.parse(raw); if(Array.isArray(v)) return v; }
  }catch(e){}
  return clone(window.DEFAULT_EVENTS || []);
}
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(events)); }catch(e){} }
function loadCleared(){ try{ const v=JSON.parse(localStorage.getItem(CLEARED_KEY)); if(Array.isArray(v)) return v; }catch(e){} return []; }
let cleared = loadCleared();
function saveCleared(){ try{ localStorage.setItem(CLEARED_KEY, JSON.stringify(cleared)); }catch(e){} }
function markCleared(mon){ if(!cleared.includes(mon)){ cleared.push(mon); saveCleared(); } }
function unmarkCleared(mon){ if(cleared.includes(mon)){ cleared=cleared.filter(m=>m!==mon); saveCleared(); } }
/* Пустая неделя в будущем заполняется по образцу обычной недели */
function ensureWeek(mon){
  if(mon <= LAST_FILLED_MONDAY || cleared.includes(mon)) return;
  if(weekEvents(mon).length) return;
  if(!weekEvents(TEMPLATE_MONDAY).length) return;
  copyWeek(TEMPLATE_MONDAY, mon);
}
function uid(){ return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2,6); }

/* ---------- даты ---------- */
function iso(d){ const z=n=>String(n).padStart(2,'0'); return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate()); }
function parse(s){ const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); }
function addDays(s,n){ const d=parse(s); d.setDate(d.getDate()+n); return iso(d); }
function mondayOf(s){ const d=parse(s); const k=(d.getDay()+6)%7; d.setDate(d.getDate()-k); return iso(d); }
function weekNumber(mon){ return 14 + Math.round((parse(mon)-parse(WEEK14_MONDAY))/(7*864e5)); }
function mins(t){ const [h,m]=t.split(':').map(Number); return h*60+m; }
function fmtDur(m){ const h=Math.floor(m/60), r=m%60; return (h?h+' ч':'')+(h&&r?' ':'')+(r?r+' мин':'') || '0 мин'; }
function longDate(s){ const d=parse(s); return DAYS_FULL[d.getDay()]+', '+d.getDate()+' '+MONTHS[d.getMonth()]; }
function rangeText(mon){ const a=parse(mon), b=parse(addDays(mon,6));
  return a.getMonth()===b.getMonth() ? a.getDate()+' – '+b.getDate()+' '+MONTHS[b.getMonth()]
    : a.getDate()+' '+MONTHS[a.getMonth()]+' – '+b.getDate()+' '+MONTHS[b.getMonth()]; }
function dayEvents(s){ return events.filter(e=>e.date===s).sort((a,b)=>mins(a.start)-mins(b.start)); }

/* ---------- отрисовка ---------- */
function render(){
  const mon = mondayOf(selected);
  ensureWeek(mon);
  $('weekNo').textContent = 'Неделя ' + weekNumber(mon);
  $('weekRange').textContent = rangeText(mon);
  renderStrip(mon);
  renderDay();
}
function renderStrip(mon){
  const strip = $('strip'); strip.textContent='';
  const today = iso(new Date());
  for(let i=0;i<7;i++){
    const s = addDays(mon,i);
    const b = document.createElement('button');
    b.className='chip'; b.type='button';
    b.setAttribute('aria-pressed', String(s===selected));
    if(s===today) b.setAttribute('aria-current','date');
    b.setAttribute('aria-label', longDate(s));
    const dn=document.createElement('span'); dn.className='dn'; dn.textContent=DAYS_SHORT[i];
    const num=document.createElement('span'); num.className='num'; num.textContent=parse(s).getDate();
    const bar=document.createElement('div'); bar.className='bar';
    dayEvents(s).forEach(e=>{
      const st=Math.max(DAY_FROM,mins(e.start)), en=Math.min(DAY_TO,mins(e.end));
      if(en<=st) return;
      const seg=document.createElement('i'); seg.dataset.cat=e.cat;
      if(e.cat==='Дорога') seg.className='road'; else if(QUIET.has(e.cat)) seg.className='quiet';
      seg.style.top=((st-DAY_FROM)/(DAY_TO-DAY_FROM)*100)+'%';
      seg.style.height=((en-st)/(DAY_TO-DAY_FROM)*100)+'%';
      seg.style.left='0'; seg.style.right='0'; seg.style.top=seg.style.top;
      bar.appendChild(seg);
    });
    const dot=document.createElement('span'); dot.className='todaydot';
    b.append(dn,num,bar,dot);
    b.addEventListener('click',()=>{ selected=s; render(); });
    strip.appendChild(b);
  }
}
function renderDay(){
  $('dayTitle').textContent = longDate(selected);
  const list = dayEvents(selected);
  const tl = $('timeline'); tl.textContent='';
  $('empty').hidden = list.length>0;
  // итоги
  const totals = {};
  list.forEach(e=>{ const d=mins(e.end)-mins(e.start); if(d>0) totals[e.cat]=(totals[e.cat]||0)+d; });
  const tt = $('totals'); tt.textContent='';
  ['Пары','Учёба','С девушкой','Созвон','Дорога'].forEach(c=>{
    if(!totals[c]) return;
    const li=document.createElement('li'); li.dataset.cat=c; li.textContent=c+': '+fmtDur(totals[c]); tt.appendChild(li);
  });
  const now = new Date(); const isToday = iso(now)===selected; const nm = now.getHours()*60+now.getMinutes();
  const past = selected < iso(now);
  list.forEach(e=>{
    const li=document.createElement('li'); li.className='stop'; li.dataset.cat=e.cat;
    if(QUIET.has(e.cat)) li.classList.add('quiet');
    const s=mins(e.start), en=mins(e.end);
    if(past || (isToday && en<=nm)) li.classList.add('past');
    if(isToday && s<=nm && nm<en) li.classList.add('now');
    const when=document.createElement('div'); when.className='when';
    const b=document.createElement('b'); b.textContent=e.start;
    const sp=document.createElement('span'); sp.textContent=e.end;
    when.append(b,sp);
    const rail=document.createElement('div'); rail.className='rail';
    const node=document.createElement('span'); node.className='node'; rail.appendChild(node);
    const card=document.createElement('button'); card.type='button'; card.className='card';
    card.style.setProperty('--h', Math.min(150,Math.max(56,(en-s)*0.6))+'px');
    const t=document.createElement('div'); t.className='t'; t.textContent=e.title;
    const m=document.createElement('div'); m.className='m';
    const tag=document.createElement('span'); tag.className='tag'; tag.textContent=e.cat;
    m.append(tag, document.createTextNode(' · '+fmtDur(en-s)+(e.place?' · '+e.place:'')));
    card.append(t,m);
    card.addEventListener('click',()=>openEdit(e.id));
    li.append(when,rail,card);
    tl.appendChild(li);
  });
}

/* ---------- редактирование ---------- */
const dlg=$('editDlg'); let editingId=null;
CATS.forEach(c=>{ const o=document.createElement('option'); o.value=c; o.textContent=c; $('fCat').appendChild(o); });
function openEdit(id){
  editingId=id; $('fError').hidden=true;
  const e = id ? events.find(x=>x.id===id) : {date:selected,start:'09:00',end:'10:00',cat:'Учёба',title:'',place:''};
  $('editTitle').textContent = id ? 'Изменить событие' : 'Новое событие';
  $('fTitle').value=e.title; $('fStart').value=e.start; $('fEnd').value=e.end;
  $('fDate').value=e.date; $('fCat').value=e.cat; $('fPlace').value=e.place||'';
  $('delBtn').style.visibility = id ? 'visible':'hidden';
  dlg.showModal(); $('fTitle').focus();
}
$('addBtn').addEventListener('click',()=>openEdit(null));
$('cancelBtn').addEventListener('click',()=>dlg.close());
$('editForm').addEventListener('submit',ev=>{
  ev.preventDefault();
  const o={ title:$('fTitle').value.trim(), start:$('fStart').value, end:$('fEnd').value,
    date:$('fDate').value, cat:$('fCat').value, place:$('fPlace').value.trim() };
  if(!o.title||!o.start||!o.end||!o.date){ return err('Заполни название, время и дату.'); }
  if(mins(o.end)<=mins(o.start)){ return err('Конец должен быть позже начала.'); }
  if(editingId){ const i=events.findIndex(x=>x.id===editingId); events[i]={...events[i],...o}; }
  else events.push({id:uid(),...o});
  save(); selected=o.date; dlg.close(); render();
});
function err(msg){ const p=$('fError'); p.textContent=msg; p.hidden=false; }
$('delBtn').addEventListener('click',()=>{
  if(!confirm('Удалить это событие?')) return;
  events=events.filter(x=>x.id!==editingId);
  const _m=mondayOf(selected); if(!weekEvents(_m).length) markCleared(_m);
  save(); dlg.close(); render();
});

/* ---------- недели ---------- */
function weekEvents(mon){ const end=addDays(mon,6); return events.filter(e=>e.date>=mon && e.date<=end); }
function copyWeek(fromMon,toMon){
  const shift=Math.round((parse(toMon)-parse(fromMon))/864e5);
  const src=weekEvents(fromMon);
  events=events.filter(e=>!(e.date>=toMon && e.date<=addDays(toMon,6)));
  src.forEach(e=>events.push({...e,id:uid(),date:addDays(e.date,shift)}));
  unmarkCleared(toMon); save(); return src.length;
}
const tools=$('toolsDlg');
function msg(t){ $('toolsMsg').textContent=t; }
$('toolsBtn').addEventListener('click',()=>{ msg(''); tools.showModal(); });
$('closeTools').addEventListener('click',()=>tools.close());
$('copyFromPrev').addEventListener('click',()=>{
  const mon=mondayOf(selected), prev=addDays(mon,-7);
  if(!weekEvents(prev).length) return msg('На прошлой неделе нет событий.');
  if(weekEvents(mon).length && !confirm('Текущая неделя будет заменена. Продолжить?')) return;
  const n=copyWeek(prev,mon); render(); msg('Скопировано событий: '+n+'.');
});
$('copyToNext').addEventListener('click',()=>{
  const mon=mondayOf(selected), next=addDays(mon,7);
  if(!weekEvents(mon).length) return msg('На этой неделе нет событий.');
  if(weekEvents(next).length && !confirm('Следующая неделя будет заменена. Продолжить?')) return;
  const n=copyWeek(mon,next); render(); msg('Скопировано событий: '+n+'. Можешь перейти на следующую неделю и поправить.');
});
$('clearWeek').addEventListener('click',()=>{
  const mon=mondayOf(selected);
  if(!confirm('Удалить все события этой недели?')) return;
  events=events.filter(e=>!(e.date>=mon && e.date<=addDays(mon,6))); markCleared(mon); save(); render(); msg('Неделя очищена.');
});
$('prevWeek').addEventListener('click',()=>{ selected=addDays(selected,-7); render(); });
$('nextWeek').addEventListener('click',()=>{ selected=addDays(selected,7); render(); });
$('todayBtn').addEventListener('click',()=>{ selected=iso(new Date()); render(); });

/* ---------- данные: экспорт/импорт ---------- */
$('exportBtn').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(events,null,1)],{type:'application/json'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='moya-nedelya-'+iso(new Date())+'.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
});
$('importBtn').addEventListener('click',()=>$('importFile').click());
$('importFile').addEventListener('change',ev=>{
  const f=ev.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=()=>{
    try{
      const v=JSON.parse(r.result);
      if(!Array.isArray(v)||!v.every(e=>e&&e.date&&e.start&&e.end&&e.title)) throw new Error();
      if(!confirm('Текущее расписание будет заменено данными из файла. Продолжить?')) return;
      events=v.map(e=>({id:e.id||uid(),date:e.date,start:e.start,end:e.end,cat:CATS.includes(e.cat)?e.cat:'Отдых',title:String(e.title),place:e.place||''}));
      cleared=[]; saveCleared(); save(); render(); msg('Загружено событий: '+events.length+'.');
    }catch(_){ msg('Не получилось прочитать файл. Нужен JSON, который скачан из этого приложения.'); }
    ev.target.value='';
  };
  r.readAsText(f);
});
$('resetBtn').addEventListener('click',()=>{
  if(!confirm('Все твои правки пропадут, вернётся исходное расписание. Продолжить?')) return;
  events=clone(window.DEFAULT_EVENTS||[]); cleared=[]; saveCleared(); save(); render(); msg('Исходное расписание восстановлено.');
});

/* первый показ: если сегодня вне данных — открыть ближайшую неделю с событиями */
(function init(){
  if(mondayOf(selected) <= LAST_FILLED_MONDAY && !weekEvents(mondayOf(selected)).length && events.length){
    const dates=events.map(e=>e.date).sort();
    selected = selected<dates[0] ? dates[0] : dates[dates.length-1];
  }
  render();
  setInterval(()=>{ if(iso(new Date())===selected) renderDay(); },60000);
})();
})();
