const magic='DTBOOK1\n'
async function bookKey(password,salt){
 const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function seal(book,blob,password){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const json=new TextEncoder().encode(JSON.stringify({name:book.name,pages:book.pages}))
 const length=new DataView(new ArrayBuffer(4));length.setUint32(0,json.length)
 const full=await new Blob([length,json,blob]).arrayBuffer()
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await bookKey(password,salt),full)
 const result=new Blob([magic,salt,iv,bytes],{type:'application/octet-stream'})
 // Keep small backups lossless through text-only Git clients. Large books stay binary.
 if(result.size>700000)return result
 const raw=new Uint8Array(await result.arrayBuffer()),chunks=[]
 for(let i=0;i<raw.length;i+=12288)chunks.push(btoa(String.fromCharCode(...raw.subarray(i,i+12288))))
 return new Blob(['DTBOOK2\n',...chunks],{type:'application/octet-stream'})
}
async function unseal(file,password){
 const bytes=await file.slice(0,8).text()==='DTBOOK2\n'
   ? Uint8Array.from(atob(await file.slice(8).text()),c=>c.charCodeAt(0))
   : new Uint8Array(await file.arrayBuffer())
 if(new TextDecoder().decode(bytes.slice(0,8))!==magic)throw Error()
 const key=await bookKey(password,bytes.slice(8,24))
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(24,36)},key,bytes.slice(36))
 const len=new DataView(plain).getUint32(0)
 const {name,pages}=JSON.parse(new TextDecoder().decode(plain.slice(4,4+len)))
 const original=new Blob([plain.slice(4+len)],{type:'application/pdf'})
 if(typeof name!=='string'||!name.toLowerCase().endsWith('.pdf')||!Array.isArray(pages)||!pages.length||
 !pages.every(p=>typeof p.text==='string'&&typeof p.table==='string'&&Array.isArray(p.boxes)&&p.boxes.every(b=>Array.isArray(b)&&b.length===4&&b.every(x=>Number.isFinite(x)&&x>=0&&x<=1.001)))||
 !(await original.slice(0,1024).text()).includes('%PDF-'))throw Error()
 return {name,pages,original}
}
function archiveLink(action){
 // Derive the companion repository from this project's Pages URL.
 const url=new URL(location.href)
 if(!url.hostname.endsWith('.github.io'))return ''
 const owner=url.hostname.split('.')[0],project=url.pathname.split('/')[1]
 if(!/^[a-z0-9-]+$/i.test(owner)||!/^[a-z0-9_-]+$/i.test(project))return ''
 return `https://github.com/${owner}/${project}_private/${action}/main/books`
}
function backupDialog(id,file=null){
 const user=me(),b=bookIndex.find(x=>x.id===id),dialog=document.createElement('dialog')
 dialog.innerHTML=`<form><div class="row"><h2>${file?'교재 복원':'비공개 백업'}</h2><button type="button">닫기</button></div>
 <p>${file?'백업을 만들 때 정한 암호를 입력하세요. 현재 학습자에게 사본을 추가해요.':'원본과 수정한 글을 암호화한 .dtbook 파일로 내려받아요. 암호를 잊으면 복원할 수 없어요.'}</p>
 <label>백업 암호<input type="password" required minlength="10" placeholder="10자 이상" autocomplete="off"></label>
 ${file?'':'<label>암호 확인<input type="password" required minlength="10" autocomplete="off"></label>'}
 <button type="submit" class="primary">${file?'복원하기':'암호화 파일 받기'}</button>
 ${!file&&location.hostname==='127.0.0.1'?'<button type="submit" value="remote">GitHub에 직접 저장</button>':''}
 <p role="status"></p></form>`
 document.body.append(dialog);dialog.showModal()
 dialog.querySelector('[type=button]').onclick=()=>dialog.close()
 dialog.onclose=()=>dialog.remove()
 dialog.querySelector('form').onsubmit=async e=>{
   e.preventDefault()
   const [a,c]=dialog.querySelectorAll('input'),out=dialog.querySelector('[role=status]'),submit=e.submitter||dialog.querySelector('[type=submit]')
   if(c&&c.value!==a.value){out.textContent='두 암호가 달라요.';return}
   const remote=submit.value==='remote'
   if(remote&&!confirm('로컬 서버에 설정한 비공개 GitHub 저장소에 암호화한 교재 사본을 보낼까요?'))return
   dialog.querySelectorAll('[type=submit]').forEach(x=>x.disabled=true);out.textContent='처리 중이에요.'
   try{
     if(file){
       const {name,pages,original}=await unseal(file,a.value)
       if(!dialog.open||user!==me())return
       if(!user.shelf){user.shelf=crypto.randomUUID();save()}
       if(!persistent)throw Error()
       await storeBook({name,pages,id:crypto.randomUUID(),owner:user.shelf,added:Date.now()},original)
       await reloadBooks();notify('교재를 복원했어요.')
     }else{
       const blob=await seal(b,await originals(id),a.value)
       if(!dialog.open)return
       if(remote){
         if(blob.size>95*1024*1024){out.textContent='직접 저장은 95MB 이하만 가능해요.';return}
         const res=await fetch('/private-backup',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:blob})
         const result=await res.json()
         out.textContent=res.ok?'저장 완료 · '+result.repo+'/books/'+result.name:result.error
         a.value=c.value=''
         return
       }
       download('book-'+crypto.randomUUID()+'.dtbook',blob)
       if(archiveLink('upload')){
         a.value=c.value=''
         out.innerHTML=`암호화 파일을 받았어요. GitHub에 보관하려면 아래에서 방금 받은 .dtbook 파일만 선택하세요. 저장소의 Private 표시를 먼저 확인하세요.<br><a target="_blank" rel="noopener noreferrer" class="button" href="${archiveLink('upload')}">GitHub에 파일 올리기 ↗</a>`
         return
       }
     }
     dialog.close()
   }catch{out.textContent=file?'암호와 파일 형식, 저장 공간을 확인하세요.':'백업 파일을 만들지 못했어요.'}
   finally{dialog.querySelectorAll('[type=submit]').forEach(x=>x.disabled=false)}
 }
}
async function unsealBook(f){
 if(!f)return
 if(![magic,'DTBOOK2\n'].includes(await f.slice(0,8).text())||f.size>180000000)return notify('교재 백업 파일을 확인하세요.')
 backupDialog(null,f)
}
