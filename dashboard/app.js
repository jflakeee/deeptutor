const el=id=>document.getElementById(id), main=el('main')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const key='dt.study.v1',days=['일','월','화','수','목','금','토']
let anim=0,timeout,selected=dateKey(),editing='',current=0,query='',profile=0
function fresh(name){return {name,events:[],history:[],docs:[]}}
function valid(s){
 const day=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&dateKey(new Date(d+'T12:00:00'))===d
 return Array.isArray(s)&&s.length>0&&s.every(u=>(!u.shelf||typeof u.shelf==='string')&&typeof u.name==='string'&&u.name.length<=18&&
 Array.isArray(u.events)&&u.events.every(e=>typeof e.id==='string'&&/^[a-z0-9-]+$/.test(e.id)&&day(e.date)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)&&typeof e.done==='boolean'&&typeof e.title==='string'&&e.title.length<=64)&&
 Array.isArray(u.history)&&u.history.every(h=>Number.isInteger(h.id)&&!!bank[h.id]&&typeof h.ok==='boolean'&&day(h.date))&&
 Array.isArray(u.docs)&&u.docs.every(d=>typeof d.name==='string'&&typeof d.body==='string'))
}
let users=[fresh('학습자 1')],persistent=true
try{
 const stored=JSON.parse(localStorage.getItem(key)||'null')
 if(valid(stored))users=stored
 else if(stored!==null)persistent=false
 localStorage.setItem(key+'.test','1');localStorage.removeItem(key+'.test')
}catch{persistent=false}
const me=()=>users[profile]
function save(){
 if(persistent)try{localStorage.setItem(key,JSON.stringify(users))}catch{persistent=false}
 el('saveState').textContent=persistent?'이 브라우저에 저장 · 관리 ›':'임시 저장 중 · 백업 필요 ›'
 if(!persistent)notify('브라우저에 저장할 수 없어요. 기록을 파일로 백업하세요.')
}
function notify(s){clearTimeout(timeout);el('toast').textContent=s;timeout=setTimeout(()=>el('toast').textContent='',3600)}
function download(name,blob){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
const heading=(title,desc)=>`<div class="head"><h1>${title}</h1><span class="sub">${desc}</span></div>`
function pretty(date){
 const d=new Date(date+'T12:00:00')
 return `${d.getMonth()+1}월 ${d.getDate()}일 ${days[d.getDay()]}요일`
}
const nav={home:'홈',library:'자료실',studio:'시각화',video:'영상',quiz:'복습',plan:'일정'}
function go(p){if(location.hash==='#'+p)render();else location.hash=p}
function render(){
 stopLesson()
 const views={home,library:searchPage,studio,video,quiz,plan,settings}
 const p=location.hash.slice(1),active=Object.hasOwn(views,p)?p:'home'
 el('nav').innerHTML=Object.entries(nav).map(([k,v])=>`<a href="#${k}" ${k===active?'aria-current="page"':''}>${v}</a>`).join('')
 el('account').textContent=me().name+' ⌄'
 document.title=(nav[active]||'기록 관리')+' · DeepTutor'
 closeReader();views[active]();window.scrollTo(0,0)
}
function art(){
 let dots=''
 for(let i=0;i<10;i++){
   const x=72+i%5*43,y=108+Math.floor(i/5)*44
   dots+=`<rect x="${x-19}" y="${y-19}" width="38" height="38" rx="10" fill="#dceee8"/>`
   if(i<8)dots+=`<circle cx="${x}" cy="${y}" r="15" fill="#22947d"/><circle cx="${x-4}" cy="${y-5}" r="5" fill="#58bba3"/>`
 }
 return `<svg viewBox="0 0 340 270" aria-hidden="true"><circle cx="204" cy="125" r="150" fill="#ffffff09"/>
 <path d="M30 61l4 12 12 4-12 4-4 12-4-12-12-4 12-4zm242 121 6 18 18 5-18 6-6 17-6-17-17-6 17-5z" fill="#fcdc8b"/>
 <g transform="rotate(-10 160 130)"><rect x="37" y="84" width="245" height="117" rx="22" fill="#76bfa9"/><rect x="35" y="72" width="245" height="117" rx="22" fill="#fffdf5"/>${dots}</g>
 <g fill="#ffca62" stroke="#ffe1a0" stroke-width="3"><circle cx="206" cy="43" r="17"/><circle cx="249" cy="27" r="17"/><circle cx="103" cy="231" r="17"/><circle cx="146" cy="223" r="17"/><circle cx="189" cy="215" r="17"/></g>
 <path d="M269 39Q325 72 256 119m4-12-6 14 16 1" fill="none" stroke="white" stroke-dasharray="5 6" stroke-width="2.6" stroke-linecap="round"/></svg>`
}
function tasks(date,homeView=false){
 const arr=me().events.filter(e=>e.date===date).sort((a,b)=>a.time.localeCompare(b.time))
 return arr.map(e=>`<div class="task ${e.done?'done':''}"><input type="checkbox" aria-label="${esc(e.title)} 완료" ${e.done?'checked':''} onchange="toggleTask('${e.id}')"><span><small>${e.time}</small><br>${esc(e.title)}</span><button class="text" onclick="edit('${e.id}')">수정</button>${homeView?'':`<button class="text danger" onclick="removeTask('${e.id}')">삭제</button>`}</div>`).join('')||'<div class="empty">등록된 일정이 없어요.<br><button class="text" onclick="edit()">＋ 공부할 시간 정하기</button></div>'
}
function home(){
 const today=dateKey(),h=me().history,t=h.filter(e=>e.date===today),cards=review(h,today)
 const due=cards.filter(c=>c.seen&&c.due<=today).length
 const counts=Array.from({length:7},(_,i)=>{const d=shiftDay(today,i-6);return {day:days[new Date(d+'T12:00:00').getDay()],n:h.filter(x=>x.date===d).length}})
 selected=today
 reloadBooks()
 main.innerHTML=`<div class="row head"><h1>오늘의 공부</h1><span class="sub">${pretty(today)}</span></div>
 <div class="grid"><div class="stack">
 <div class="hero"><article><span class="badge">오늘의 수학 &nbsp;·&nbsp; 덧셈</span><h2>10을 만들어 더하기</h2><p>구슬을 옮겨 8 + 5를 풀어 보세요.</p><button onclick="go('studio')">시작하기 &nbsp; →</button></article>${art()}</div>
 <div class="tiles">${[['오늘 푼 문제',t.length,'개'],['복습할 문제',due,'개'],['누적 정답률',h.length?Math.round(h.filter(e=>e.ok).length/h.length*100):'–','%']].map(([label,v,u])=>`<div class="card metric"><small>${label}</small><strong>${v}<small>${u}</small></strong></div>`).join('')}</div>
 <div class="card"><div class="row"><h2>과목별 학습</h2><button class="text" onclick="go('quiz')">${due?'복습하기':'문제 풀기'} →</button></div>
 ${['수학','국어','과학'].map((s,i)=>{
 const all=cards.filter(c=>bank[c.id][0]===s),n=all.filter(c=>c.stage>0).length
 return `<div class="task"><b>${s}</b><span><progress aria-label="${s} 정답" value="${n}" max="${all.length}"></progress></span><small>${n} / ${all.length}문제</small></div>`
 }).join('')}<small>문제별로 마지막에 맞힌 답을 집계해요.</small></div></div>
 <aside class="stack"><div class="card"><div class="row"><h2>오늘 일정</h2><button class="soft" onclick="edit()">＋ 추가</button></div>${tasks(today,true)}</div>
 <div class="card"><div class="row"><h2>최근 7일</h2><small>풀이 수</small></div>
 <div class="chart">${counts.map(c=>`<div><b>${c.n}</b><i style="height:${Math.round(90*c.n/Math.max(1,...counts.map(o=>o.n)))}px"></i><small>${c.day}</small></div>`).join('')}</div>
 <div class="row"><span>한 주 동안 푼 문제</span><b>${counts.reduce((n,c)=>n+c.n,0)}개</b></div></div>
 <button class="card row" onclick="go('library')">학습 자료 검색 <span><span id="docCount">${library.length+me().docs.length+bookIndex.length}</span>개 &nbsp; →</span></button></aside></div>`
}
function plan(){
 const week=Array.from({length:7},(_,i)=>shiftDay(selected,i-(new Date(selected+'T12:00:00').getDay()+6)%7))
 main.innerHTML=heading('학습 일정','시작 시각은 이 기기의 현지 시간을 따릅니다.')+`<div class="grid"><section class="card">
 <div class="row"><h2>${selected.slice(0,4)}년 ${pretty(selected)}</h2><button class="primary" onclick="edit()">＋ 일정 추가</button></div>
 <div class="week">${week.map((d,i)=>`<button class="${d===selected?'primary':''}" onclick="pick('${d}')"><small>${days[(i+1)%7]}</small><b>${+d.slice(-2)}</b><i style="background:${me().events.some(e=>e.date===d)?'#edac40':'transparent'}"></i></button>`).join('')}</div>
 <div class="row"><button onclick="pick(shiftDay(selected,-7))">‹ 이전 주</button><button onclick="pick(dateKey())">오늘</button><button onclick="pick(shiftDay(selected,7))">다음 주 ›</button></div>${tasks(selected)}</section>
 <aside class="card"><h2>예정된 공부</h2>${me().events.filter(e=>!e.done&&e.date>=dateKey()).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(e=>`<div class="task"><span>${esc(e.title)}<br><small>${e.date} · ${e.time}</small></span><button onclick="pick('${e.date}')">보기</button></div>`).join('')||'<p>예정된 공부가 없어요.</p>'}
 <p class="sub">앞으로 할 일을 20분 단위로 내보내요. 휴대폰 캘린더에서 파일을 가져오세요.</p><button onclick="exportPlan()">캘린더 저장 (.ics)</button></aside></div>`
}
function pick(d){selected=d;plan()}
function exportPlan(){
 const items=me().events.filter(e=>e.date>=dateKey()&&!e.done)
 if(!items.length)return notify('내보낼 일정이 없어요.')
 download('study.ics',new Blob([ics(items)],{type:'text/calendar;charset=utf-8'}))
}
function edit(id=''){
 editing=id
 const e=me().events.find(x=>x.id===id)||{title:'',time:'20:00',date:selected}
 for(const k of ['title','time','date'])el('planForm').elements[k].value=e[k]
 el('modal').showModal()
}
el('planForm').onsubmit=e=>{
 e.preventDefault()
 const item=Object.fromEntries(new FormData(e.target));item.title=item.title.trim()
 if(!item.title)return
 const prev=me().events.find(x=>x.id===editing)
 if(prev)Object.assign(prev,item)
 else me().events.push({...item,id:Date.now().toString(36),done:false})
 el('modal').close();selected=item.date;save()
 if(location.hash==='#plan'||selected===dateKey())render();else go('plan')
}
function removeTask(id){if(confirm('일정을 삭제할까요?')){me().events=me().events.filter(e=>e.id!==id);save();plan()}}
function toggleTask(id){const e=me().events.find(x=>x.id===id);e.done=!e.done;save();render()}

