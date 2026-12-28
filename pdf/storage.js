let dbHandle, pdfEngine, bookIndex=[],importJob=null
function database(){
 if(!dbHandle)dbHandle=new Promise((resolve,reject)=>{
   const req=indexedDB.open('deeptutor-books-v1',1)
   req.onupgradeneeded=()=>{
     req.result.createObjectStore('books',{keyPath:'id'}).createIndex('owner','owner')
     req.result.createObjectStore('originals')
   }
   req.onerror=()=>reject(req.error)
   req.onsuccess=()=>resolve(req.result)
 })
 return dbHandle
}
async function booksTx(write,fn){
 const db=await database()
 return new Promise((resolve,reject)=>{
   const t=db.transaction(['books','originals'],write?'readwrite':'readonly')
   t.onabort=()=>reject(t.error||Error('저장이 중단됐어요.'))
   t.onerror=()=>reject(t.error)
   let req
   try{req=fn(t.objectStore('books'),t.objectStore('originals'))}
   catch(e){t.abort();reject(e)}
   t.oncomplete=()=>resolve(req?.result)
 })
}
function storeBook(book,file){
 return booksTx(true,(books,files)=>{if(file)files.put(file,book.id);return books.put(book)})
}
function eraseBooks(ids){
 return booksTx(true,(books,files)=>{for(const id of ids){books.delete(id);files.delete(id)}})
}
const originals=id=>booksTx(false,(_,files)=>files.get(id))
const ownedBooks=owner=>booksTx(false,books=>books.index('owner').getAll(owner))
function resetBooks(){
 bookIndex=[]
 if(importJob)importJob.cancelled=true
 closeReader()
}
async function reloadBooks(){
 if(!me().shelf||!window.indexedDB)return
 const user=me()
 try{
   const records=await ownedBooks(user.shelf)
   if(user!==me())return
   bookIndex=records.sort((a,b)=>b.added-a.added)
   if(el('bookList')){listBooks();if(query)lookup(query)}
   if(el('docCount'))el('docCount').textContent=library.length+user.docs.length+records.length
 }catch{notify('PDF 저장소를 열지 못했어요. 사이트 저장 권한을 확인하세요.')}
}
function pdfPanel(){
 return `<section class="card pdfPanel"><div class="row"><div><h2>내 PDF 교재</h2><small>현재 학습자의 브라우저에 원본을 보관해요. 스캔본은 선택한 언어로 문자 인식을 시작해요.</small></div>
 <div class="flex"><select style="width:auto" aria-label="스캔 인식 언어" id="ocrLang"><option value="kor">한글 OCR</option><option value="eng">영어 OCR</option><option value="kor+eng">한글+영어</option></select><button class="primary" id="pdfPick" onclick="el('pdfFile').click()">＋ PDF 업로드</button>
 <input id="pdfFile" hidden type="file" accept="application/pdf,.pdf" onchange="importBook(this.files[0]);this.value=''">
 <button onclick="el('encryptedFile').click()">백업 복원</button><input id="encryptedFile" hidden type="file" accept=".dtbook" onchange="unsealBook(this.files[0]);this.value=''"></div></div>
 <small>최대 100MB · 암호가 없는 PDF · 교재 백업은 별도로 보관하세요. ${archiveLink('tree')?`<a target="_blank" rel="noopener noreferrer" href="${archiveLink('tree')}">GitHub 백업함 ↗</a>`:''}</small>
 <div id="pdfProgress" role="status"></div><div id="bookList"></div></section>`
}
function listBooks(){
 const list=el('bookList')
 if(!list)return
 list.innerHTML=bookIndex.map(b=>`<div class="task"><span><b>${esc(b.name)}</b><br><small>${b.pages.length}쪽 · 검색 가능 ${b.pages.filter(p=>p.text.trim()).length}쪽 · OCR ${b.pages.filter(p=>p.ocr).length}쪽</small></span>
 <button class="soft" onclick="openBook('${b.id}',1)">교재 열기</button>
 <button onclick="getOriginal('${b.id}')">원본 받기</button>
 <button onclick="backupDialog('${b.id}')">비공개 백업</button>
 <button class="text danger" onclick="deleteBook('${b.id}')">삭제</button></div>`).join('')
 progress()
}
async function getOriginal(id){
 const book=bookIndex.find(b=>b.id===id)
 const file=await originals(id)
 if(file&&bookIndex.includes(book))download(book.name,file)
}
async function deleteBook(id){
 if(!confirm('이 기기에서 교재 원본과 추출한 자료를 삭제할까요?'))return
 try{await eraseBooks([id]);await reloadBooks()}catch{notify('교재를 삭제하지 못했어요.')}
}
function progress(){
 if(!el('pdfProgress'))return
 const j=importJob
 el('pdfPick').disabled=!!j
 el('pdfProgress').innerHTML=j?`<div class="task"><span>${esc(j.message)}</span><button onclick="importJob.cancelled=true;this.disabled=true;this.textContent='중지 중'">중지</button></div><progress max="${j.total}" value="${j.done}"></progress>`:''
}
const assetRoot=()=>new URL('pdf/assets/',location.href).href
async function loadPDF(blob){
 const root=assetRoot()
 if(!pdfEngine){
   pdfEngine=await import(root+'pdf.min.mjs')
   pdfEngine.GlobalWorkerOptions.workerSrc=root+'pdf.worker.min.mjs'
 }
 const task=pdfEngine.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false,
   cMapUrl:root+'cmaps/',cMapPacked:true,standardFontDataUrl:root+'standard_fonts/',wasmUrl:root+'wasm/',
   useSystemFonts:true,maxImageSize:32000000})
 try{return await task.promise}catch(e){await task.destroy();throw e}
}
async function raster(page,limit=1800){
 const box=page.getViewport({scale:1})
 const viewport=page.getViewport({scale:Math.min(4,limit/Math.max(box.width,box.height))})
 const c=document.createElement('canvas');c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height)
 await page.render({canvasContext:c.getContext('2d'),viewport}).promise
 return c
}
async function ocrWorker(lang='kor'){
 const base=assetRoot()
 if(!window.Tesseract)await new Promise((resolve,reject)=>{
   const s=document.createElement('script');s.src=base+'tesseract.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s)
 })
 return window.Tesseract.createWorker(lang,1,{workerPath:base+'worker.min.js',langPath:base,corePath:base,workerBlobURL:false,logger:()=>{},errorHandler:()=>{}})
}
async function readScan(worker,page){
 const canvas=await raster(page,1600)
 const {data}=await worker.recognize(canvas,{}, {text:true,blocks:true})
 const items=[]
 for(const block of data.blocks||[])for(const p of block.paragraphs)for(const line of p.lines)for(const w of line.words){
   const {x0,y0,x1,y1}=w.bbox
   items.push({str:w.text,width:x1-x0,height:y1-y0,transform:[1,0,0,1,x0,-y1]})
 }
 return {text:data.text.trim(),table:groupPage(items).table}
}
async function importBook(file){
 if(!file||importJob)return
 const selectedUser=me()
 if(!window.indexedDB||!persistent||!window.crypto?.randomUUID)return notify('일반 브라우저에서 HTTPS 자료실을 열고 저장 권한을 허용하세요.')
 if(!file.size||file.size>104857600)return notify('100MB 이하의 PDF 파일을 선택하세요.')
 if(!(await file.slice(0,1024).text()).includes('%PDF-'))return notify('PDF 원본을 선택하세요.')
 if(importJob||me()!==selectedUser)return
 const user=me()
 if(!user.shelf){user.shelf=crypto.randomUUID();save();if(!persistent)return}
 const job=importJob={lang:el('ocrLang').value,message:'PDF를 여는 중이에요.',done:0,total:1}
 progress()
 let pdf,worker,ocrFailed=false
 try{
   pdf=await loadPDF(file)
   job.total=pdf.numPages
   const book={id:crypto.randomUUID(),owner:user.shelf,name:file.name,added:Date.now(),pages:[]}
   for(let i=1;i<=pdf.numPages;i++){
     if(job.cancelled||me()!==user)return
     job.message=`${i} / ${pdf.numPages}쪽 · 글과 그림을 읽고 있어요.`;progress()
     const record={text:'',table:'',boxes:[],ocr:false}
     let page
     try{
       page=await pdf.getPage(i)
       Object.assign(record,groupPage((await page.getTextContent()).items))
       try{record.boxes=regions(await page.getOperatorList(),pdfEngine.OPS,page.getViewport({scale:1}))}catch{}
       if(!ocrFailed&&(!record.text.trim()||record.text.length<35&&record.boxes.some(b=>b[2]*b[3]>.35))){
         job.message=`${i} / ${pdf.numPages}쪽 · OCR 처리 중`;progress()
         try{
           worker??=await ocrWorker(job.lang)
           const scan=await readScan(worker,page)
           if(scan.text.length>record.text.length){Object.assign(record,scan);record.ocr=true}
         }catch{ocrFailed=true}
       }
     }catch{record.failed=true}
     finally{page?.cleanup()}
     book.pages.push(record);job.done=i;progress()
     await new Promise(r=>setTimeout(r,0))
   }
   if(job.cancelled||user!==me())return
   await storeBook(book,file)
   if(user!==me())return
   await reloadBooks()
   notify(ocrFailed?'원본은 저장했어요. 인식되지 않은 쪽은 OCR을 다시 실행하세요.':'교재를 저장했어요. 자료실에서 검색할 수 있어요.')
 }catch(e){
   notify(e?.name==='PasswordException'?'비밀번호가 없는 사본을 선택하세요.':e?.name==='QuotaExceededError'?'저장 공간이 부족해요.':'PDF를 열거나 저장하지 못했어요. 원본과 인터넷 연결을 확인하세요.')
 }finally{
   importJob=null;progress()
   if(job.cancelled)notify('가져오기를 중지했어요.')
   await worker?.terminate();await pdf?.destroy()
 }
}
