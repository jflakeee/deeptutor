let reader=null
function closeReader(){
 const r=reader
 if(!r)return
 reader=null
 cancelAnimationFrame(r.animation)
 if(r.rec?.state==='recording')r.rec.stop()
 if(r.talking)window.speechSynthesis?.cancel()
 r.pdf?.destroy()
 r.dialog.remove()
}
async function openBook(id,num){
 closeReader()
 const book=bookIndex.find(x=>x.id===id)
 if(!book)return
 const dialog=document.createElement('dialog')
 const r=reader={book,dialog,num}
 dialog.className='reader'
 dialog.innerHTML=`<div class="row"><h2>${esc(book.name)}</h2><button onclick="closeReader()">닫기 ✕</button></div>
 <div class="row controls"><div class="flex"><button id="prevPage" onclick="showPage(reader.num-1)">‹ 이전</button>
 <input type="number" min="1" max="${book.pages.length}" aria-label="쪽 번호" id="pageNo" onchange="showPage(+this.value)">
 <span>/ ${book.pages.length}쪽</span><button id="nextPage" onclick="showPage(reader.num+1)">다음 ›</button></div>
 <button class="soft" onclick="getOriginal(reader.book.id)">원본 PDF 받기</button></div>
 <div class="readerGrid"><div id="paper">원본을 여는 중이에요.</div><section id="notes"></section></div>`
 document.body.append(dialog);dialog.oncancel=closeReader;dialog.showModal()
 try{
   const pdf=await loadPDF(await originals(id))
   if(reader!==r){pdf.destroy();return}
   r.pdf=pdf;await showPage(num)
 }catch{if(reader===r)el('paper').textContent='원본을 표시할 수 없어요. 원본 받기를 이용하세요.'}
}
function stopClass(r){
 cancelAnimationFrame(r.animation)
 if(r.rec?.state==='recording')r.rec.stop()
 if(r.talking)window.speechSynthesis?.cancel()
 r.talking=false
}
async function showPage(n){
 const r=reader
 if(!r?.pdf)return
 stopClass(r)
 n=Math.min(r.book.pages.length,Math.max(1,Math.round(n)||1))
 r.num=n;r.canvas=null;r.tab='text';r.part=0;r.version=(r.version||0)+1
 const v=r.version
 el('pageNo').value=n;el('prevPage').disabled=n<=1;el('nextPage').disabled=n>=r.book.pages.length
 el('paper').textContent='읽고 있어요.'
 readerTab('text')
 try{
   const page=await r.pdf.getPage(n)
   const canvas=await raster(page)
   if(reader!==r||v!==r.version)return
   r.canvas=canvas;canvas.setAttribute('aria-label',n+'쪽 원본')
   el('paper').replaceChildren(canvas)
   canvas.onclick=()=>canvas.classList.toggle('zoom')
   for(const b of el('notes').querySelectorAll('[data-render]'))b.disabled=false
 }catch{if(reader===r&&v===r.version)el('paper').textContent='이 쪽은 미리 볼 수 없어요.'}
}
function readerTab(tab){
 const r=reader
 stopClass(r);r.tab=tab
 const p=r.book.pages[r.num-1]
 const labels={text:'본문',images:'그림·표',study:'설명·문제',movie:'영상 강의'}
 const disabled=r.canvas?'':'disabled data-render'
 const lesson=lessonParts(p.text,r.part)
 el('notes').innerHTML=`<div class="tabs">${Object.entries(labels).map(([k,t])=>`<button class="${tab===k?'active':''}" onclick="readerTab('${k}')">${t}</button>`).join('')}</div>
 <small>출처 · ${esc(r.book.name)} ${r.num}쪽 ${p.ocr?'· OCR':''}</small><div id="pageBody"></div><p role="status" id="pageStatus"></p>`
 const div=el('pageBody')
 if(tab==='text'){
   div.innerHTML=`<label>추출한 글<textarea id="pageText" rows="11" placeholder="추출된 글이 없어요. OCR을 실행하거나 직접 입력하세요.">${esc(p.text)}</textarea></label>
   <div class="flex"><button class="primary" onclick="updateText()">수정 저장</button><button id="scan" ${disabled} onclick="rescan()">이 쪽 OCR</button></div>
   <p class="sub">원본 PDF는 바뀌지 않아요. 글을 저장하면 검색과 수업에 반영돼요. 저장하지 않고 이동하면 수정 내용이 사라져요.</p>`
 }else if(tab==='images'){
   div.innerHTML=`<div class="flex"><button ${disabled} onclick="saveCrop(-1)">전체 쪽 PNG</button>
   ${p.boxes.map((_,i)=>`<button ${disabled} onclick="saveCrop(${i})">그림 ${i+1} PNG</button>`).join('')}</div>
   <label>표로 추정한 행<textarea id="tableEdit" rows="7" placeholder="자동으로 찾은 행이 없어요. 열은 탭으로 구분하세요.">${esc(p.table)}</textarea></label>
   <button onclick="saveTable()">표 저장 · TSV 받기</button><p class="sub">글자 사이 간격으로 열을 추정해요. 복잡한 표와 스캔 이미지는 원본과 대조하세요.</p>`
 }else if(!lesson){
   div.innerHTML='<p>이 쪽에는 읽을 글이 없어요. 본문에서 OCR을 실행하거나 문장을 추가해 주세요.</p>'
 }else{
   div.innerHTML=`<label>학습할 구절<select id="excerpt" onchange="reader.part=+this.value;readerTab(reader.tab)">${lesson.parts.map((t,i)=>`<option value="${i}" ${r.part===i?'selected':''}>${i+1}. ${esc(t.slice(0,52))}</option>`).join('')}</select></label>`
   if(tab==='study'){
     const before=lesson.parts[r.part-1],after=lesson.parts[r.part+1]
     div.innerHTML+=`<h3>핵심 표현 살펴보기</h3><p>이 구절에서 <b>‘${esc(lesson.word)}’</b>에 주목하세요. ${/[0-9]/.test(lesson.word)?'이 수가 무엇을 세거나 나타내는지 단위를 찾아보세요.':'이 표현이 가리키는 것을 앞뒤 문장에서 찾아 자기 말로 바꿔 보세요.'}</p>
     <div class="result">${esc([before,lesson.sentence,after].filter(Boolean).join(' '))}</div>
     <h3 style="margin-top:18px">빈칸에 들어갈 말은?</h3><p>${esc(lesson.question)}</p>
     <form id="cloze" class="search"><input required id="guess" aria-label="빈칸의 답" autocomplete="off"><button class="primary">채점</button></form>
     <details><summary>정답 확인</summary>${esc(lesson.word)}</details>
     <button class="soft" onclick="askPage()">이 구절 쉽게 설명하기 · AI</button><div id="explain"></div>`
     el('cloze').onsubmit=e=>{
       e.preventDefault()
       el('pageStatus').textContent=el('guess').value.trim().toLowerCase()===lesson.word.toLowerCase()?'정답이에요! '+lesson.sentence:'원문에서 빠진 표현을 다시 찾아보세요.'
     }
   }else{
     div.innerHTML+=`<canvas id="clip" width="960" height="540"></canvas>
     <div class="flex"><button class="primary" ${disabled} onclick="runClass(false)">▶ 18초 강의</button>
     <button ${disabled} onclick="runClass(true)">영상 저장 · 무음</button><button onclick="stopClass(reader)">정지</button></div>
     <label class="flex"><input type="checkbox" style="width:auto" id="narrate" ${'speechSynthesis' in window?'':'disabled'}> 음성으로 읽기</label>
     <small>원문, 빈칸 문제, 정답 순으로 보여 줘요. 저장 중에는 화면을 열어 두세요.</small>`
     classFrame(el('clip'),r,lesson,0)
   }
 }
}
async function updateText(){
 const r=reader,p=r.book.pages[r.num-1],old=p.text
 p.text=el('pageText').value;r.part=0
 try{await storeBook(r.book);await reloadBooks();if(r===reader)el('pageStatus').textContent='검색 자료에 반영했어요.'}
 catch{p.text=old;if(r===reader)el('pageStatus').textContent='저장 공간을 확인하세요.'}
}
async function rescan(){
 const r=reader,v=r.version,out=el('pageStatus'),b=el('scan')
 out.textContent='글자를 읽고 있어요.';b.disabled=true
 let worker
 try{
   worker=await ocrWorker(el('ocrLang').value)
   const scan=await readScan(worker,await r.pdf.getPage(r.num))
   if(r!==reader||v!==r.version||!out.isConnected)return
   if(!scan.text){out.textContent='글을 찾지 못했어요.';return}
   el('pageText').value=scan.text
   out.textContent='인식 결과를 확인한 후 수정 저장을 누르세요.'
   const p=r.book.pages[r.num-1];p.ocr=true;if(scan.table)p.table=scan.table
 }catch{out.textContent='문자를 인식하지 못했어요. 연결과 자료를 확인하세요.'}
 finally{b.disabled=false;await worker?.terminate()}
}
function saveCrop(i){
 const r=reader,c=r.canvas
 const [x,y,w,h]=i<0?[0,0,1,1]:r.book.pages[r.num-1].boxes[i]
 const im=document.createElement('canvas');im.width=Math.ceil(w*c.width);im.height=Math.ceil(h*c.height)
 im.getContext('2d').drawImage(c,-x*c.width,-y*c.height)
 im.toBlob(blob=>{if(blob)download('page-'+r.num+(i<0?'':'-image-'+(i+1))+'.png',blob)})
}
async function saveTable(){
 const r=reader,p=r.book.pages[r.num-1];p.table=el('tableEdit').value
 if(!p.table.trim()){el('pageStatus').textContent='저장할 표가 없어요.';return}
 await storeBook(r.book)
 const tsv=p.table.split(/\r?\n/).map(row=>row.split('\t').map(cell=>/^\s*[=+@-]/.test(cell)?"'"+cell:cell).join('\t')).join('\r\n')
 download('page-'+r.num+'.tsv',new Blob(['\ufeff',tsv],{type:'text/tab-separated-values'}))
}
function askPage(){
 const r=reader,p=r.book.pages[r.num-1],s=lessonParts(p.text,r.part)
 const q='다음 구절을 쉬운 예시로 설명한 뒤 연습 문제를 내 주세요. '+s.sentence
 const prompt=tutorPrompt(q,[{name:r.book.name,heading:r.num+'쪽',body:p.text.slice(Math.max(0,p.text.indexOf(s.sentence)-900),p.text.indexOf(s.sentence)+1800)}])
 const box=el('explain')
 box.innerHTML=`<p>보낼 내용을 확인하세요. 복사해서 ChatGPT에 붙여 넣을 수 있어요.</p><textarea readonly rows="5"></textarea><div class="flex"><button>설명 요청 복사</button>${location.hostname==='127.0.0.1'?'<button id="direct">설명 생성</button>':''}</div><pre></pre>`
 const field=box.querySelector('textarea');field.value=prompt
 box.querySelector('button').onclick=async()=>{try{await navigator.clipboard.writeText(prompt);box.querySelector('pre').textContent='복사했어요.'}catch{field.select()}}
 if(el('direct'))el('direct').onclick=e=>generateAnswer(e.target,box.querySelector('pre'),prompt)
}
