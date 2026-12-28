function searchPage(){
 main.innerHTML=heading('학습 자료실','자료를 검색하고, 출처와 함께 질문을 만들어 보세요.')+pdfPanel()+`<div class="grid"><section class="card">
 <form class="search" id="find"><input aria-label="질문" id="q" placeholder="예) 연필 한 타스는 몇 자루일까?" maxlength="400" value="${esc(query)}" required><button class="primary">검색</button></form>
 <div class="flex" style="margin:14px 0">${['10 만들기','연필 한 타스','그림자'].map(q=>`<button class="soft" onclick="lookup('${q}')">${q}</button>`).join('')}</div>
 <div id="hits" aria-live="polite"></div></section>
 <aside class="card"><h2>내 텍스트 · ${me().docs.length}개</h2><p class="sub">이 학습자의 브라우저에만 추가해요. 한 파일당 200KB 이하의 텍스트를 선택하세요.</p>
 <label class="button" for="file">＋ 문서 추가 (.md, .txt)</label><input type="file" hidden id="file" accept=".md,.txt" onchange="importDoc(this)">
 ${me().docs.map((d,i)=>`<div class="task"><span>${esc(d.name)}</span><button onclick="delDoc(${i})">삭제</button></div>`).join('')}
 <div class="task"><h3>기본 자료 · ${library.length}개</h3></div>
 ${library.map(d=>`<details><summary>${esc(d.body.split('\n')[0].slice(2))}</summary><pre>${esc(d.body.slice(d.body.indexOf('\n')))}</pre><small>${esc(d.name)}</small></details>`).join('')}</aside></div>`
 listBooks();reloadBooks()
 el('find').onsubmit=e=>{e.preventDefault();lookup(el('q').value)}
 if(query)lookup(query)
 else el('hits').innerHTML='<div class="empty">위의 예시를 누르거나 질문을 입력하세요.</div>'
}
async function importDoc(input){
 const f=input.files[0],user=me()
 if(!f)return
 if(f.size>200000||!(/\.(txt|md)$/i.test(f.name)))return notify('200KB 이하인 .md 또는 .txt 파일을 선택하세요.')
 const body=await f.text()
 if(!body.trim()||user!==me())return
 user.docs.push({name:f.name,body});save();render()
}
function delDoc(i){if(confirm('선택한 문서를 삭제할까요?')){me().docs.splice(i,1);save();searchPage()}}
function lookup(value){
 query=value.trim();el('q').value=query
 const hits=indexDocs([...library,...me().docs,...pdfDocs(bookIndex)])(query)
 const div=el('hits')
 if(!hits.length){div.innerHTML='<p>근거를 찾지 못했어요. 다른 단어나 자료를 사용해 보세요.</p>';return}
 const prompt=tutorPrompt(query,hits)
 div.innerHTML=`<div class="result"><small>가장 가까운 원문 · [1]</small><h3>${esc(hits[0].title)}</h3>${esc(hits[0].body)}${hits[0].bookId?`<br><button class="soft" onclick="openBook('${hits[0].bookId}',${hits[0].page})">이 쪽에서 공부하기 →</button>`:''}</div>
 <p>아래 근거를 포함한 질문을 복사해 ChatGPT에 붙여 넣으면 설명을 받을 수 있어요.</p>
 <div class="flex"><button id="copy" class="primary">질문과 근거 복사</button>
 ${location.hostname==='127.0.0.1'?' <button id="ask">로컬 서버로 답변 생성</button>':''}</div>
 <details id="prompt"><summary>보낼 내용 확인</summary><textarea id="prepared" rows="8" readonly>${esc(prompt)}</textarea></details><pre id="reply"></pre>
 <h3>참고한 자료</h3>${hits.map((h,i)=>`<details><summary>[${i+1}] ${esc(h.name)}${h.bookId?"":" · "+esc(h.heading||h.title)}</summary>${esc(h.body)}${h.bookId?`<button class="soft" onclick="openBook('${h.bookId}',${h.page})">원본 ${h.page}쪽 보기</button>`:''}</details>`).join('')}`
 el('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText(prompt);notify('질문과 근거를 복사했어요.')}
   catch{el('prompt').open=true;el('prepared').select();notify('선택한 내용을 직접 복사해 주세요.')}
 }
 if(el('ask'))el('ask').onclick=e=>generateAnswer(e.target,el('reply'),prompt)
}
async function generateAnswer(button,out,prompt){
   if(!confirm('표시된 질문과 근거를 로컬 서버에 설정한 AI 제공자에게 전송할까요? 비용이 발생할 수 있어요.'))return
   button.disabled=true;out.textContent='답변을 작성하고 있어요.'
   try{
     const r=await fetch('/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt})})
     const result=await r.json();out.textContent=result.answer||result.error
   }catch{out.textContent='로컬 서버를 확인하세요.'}
   finally{button.disabled=false}
}
let mode='due',last=-1
function quiz(){
 const all=review(me().history,dateKey())
 const list=mode==='wrong'?all.filter(c=>c.errors):mode==='due'?all.filter(c=>c.due<=dateKey()):all
 main.innerHTML=heading('문제와 복습','틀린 문제는 다음 날부터, 연속으로 맞힌 문제는 점점 긴 간격으로 복습해요.')+`<div class="tabs">${Object.entries({due:'오늘 풀기',wrong:'오답 노트',all:'전체 문제'}).map(([k,v])=>`<button class="${mode===k?'active':''}" onclick="mode='${k}';last=-1;quiz()">${v}</button>`).join('')}</div><div class="grid"><section class="card" id="problem"></section><aside class="card"><h2>학습 기록</h2>
 ${all.filter(c=>c.seen).map(c=>`<div class="task"><span>${esc(bank[c.id][1])}<br><small>다음 복습 ${c.due} · 오답 ${c.errors}회</small></span></div>`).join('')||'<p>문제를 풀면 다음 복습 날짜가 표시돼요.</p>'}</aside></div>`
 if(!list.length){el('problem').innerHTML=mode==='wrong'?'오답이 없어요.':'오늘 풀 문제를 모두 마쳤어요!';return}
 const cards=list.map(c=>c.id)
 current=cards[(cards.indexOf(last)+1)%cards.length]
 const [subject,q,options]=bank[current]
 el('problem').innerHTML=`<div class="row"><span class="badge">${subject}</span><small>선택한 문제 ${list.length}개</small></div><p></p><h2>${q}</h2>
 <div class="options">${options.map((o,i)=>`<button onclick="answer(${i})">${['①','②','③'][i]} &nbsp; ${o}</button>`).join('')}</div><div id="feedback" aria-live="polite"></div>`
}
function answer(i){
 const buttons=document.querySelectorAll('.options button')
 if(buttons[0].disabled)return
 const [,,opts,right,why]=bank[current],ok=i===right
 buttons.forEach(b=>b.disabled=true);buttons[right].className='right';if(!ok)buttons[i].className='wrong'
 me().history.push({id:current,ok,date:dateKey()});save();last=current
 const due=review(me().history,dateKey()).find(c=>c.id===current).due
 el('feedback').innerHTML=`<div class="result"><h3>${ok?'정답이에요!':'정답은 '+opts[right]+'예요.'}</h3><p>${why}</p><small>다음 복습 · ${due}</small></div><p></p><button class="primary" onclick="quiz()">다음 →</button>`
}
function switchUser(n){
 resetBooks();profile=n;query='';selected=dateKey();mode='due';last=-1
 go('home')
}
function settings(){
 main.innerHTML=heading('학습자와 기록','학습자 구분은 같은 브라우저 안에서만 적용되며 비밀번호 잠금 기능은 없어요.')+`<div class="grid">
 <section class="card"><h2>학습자 선택</h2>
 ${users.map((u,i)=>`<div class="task"><span>${esc(u.name)}</span><button onclick="switchUser(${i})">${profile===i?'현재 학습자':'선택'}</button></div>`).join('')}
 <form class="task" id="newUser"><span><input maxlength="18" placeholder="새 별명" aria-label="새 별명" required id="nick"></span><button class="primary">추가</button></form>
 <div class="task"><button class="danger" onclick="removeUser()">현재 학습자와 기록 삭제</button></div></section>
 <aside class="card"><h2>기록 보관</h2>
 <p>모든 학습자의 일정, 풀이 기록, 텍스트 문서를 저장해요. PDF는 자료실에서 교재별로 비공개 백업을 받으세요. 개인 백업은 공개 저장소에 올리지 마세요.</p>
 <button onclick="download('deeptutor-backup.json',new Blob([JSON.stringify(users)],{type:'application/json'}))">기록 백업 (PDF 제외)</button>
 <label class="button" for="restore">백업 불러오기</label><input id="restore" hidden type="file" accept=".json" onchange="restoreData(this)">
 <small style="display:block">브라우저의 사이트 데이터를 지우면 학습 기록도 사라져요. 같은 도메인의 다른 페이지에서도 브라우저 저장소에 접근할 수 있어요.</small></aside></div>`
 el('newUser').onsubmit=e=>{
   e.preventDefault();const n=el('nick').value.trim()
   if(!n||users.some(u=>u.name===n))return notify('다른 별명을 입력하세요.')
   users.push(fresh(n));save();switchUser(users.length-1)
 }
}
async function removeUser(){
 if(!confirm('현재 학습자의 모든 자료, 일정과 풀이 기록이 삭제됩니다. 계속할까요?'))return
 if(importJob)return notify('먼저 PDF 가져오기를 마쳐 주세요.')
 if(me().shelf){
   const owner=me().shelf
   try{await eraseBooks((await ownedBooks(owner)).map(b=>b.id))}catch{return notify('PDF 삭제를 완료하지 못했어요.')}
   if(me().shelf!==owner)return
 }
 users.splice(profile,1);if(!users.length)users.push(fresh('학습자 1'))
 save();switchUser(0)
}
async function restoreData(input){
 try{
   const f=input.files[0];if(!f||f.size>15000000)throw Error()
   const data=JSON.parse(await f.text())
   if(!valid(data))throw Error()
   if(!confirm('PDF는 유지하고 다른 기록을 백업 파일의 내용으로 바꿀까요?'))return
   if(importJob)return notify('먼저 PDF 가져오기를 마쳐 주세요.')
   for(const u of data){
     const prior=users.find(a=>a.shelf&&a.shelf===u.shelf&&a.name===u.name)
     if(!prior)delete u.shelf
   }
   for(const u of users)if(u.shelf&&!data.some(d=>d.shelf===u.shelf))data.push({...fresh(u.name.slice(0,12)+' (PDF)'),shelf:u.shelf})
   localStorage.setItem(key,JSON.stringify(data))
   persistent=true;users=data;save();switchUser(0)
 }catch{notify('백업 형식과 저장 공간을 확인하세요.')}
}
window.addEventListener('hashchange',render)
el('saveState').textContent=persistent?'이 브라우저에 저장 · 관리 ›':'임시 저장 중 · 백업 필요 ›'
render()
