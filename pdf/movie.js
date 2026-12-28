function lessonLines(g,s,max){
 let rows=[],line=''
 for(const c of s){
   if(g.measureText(line+c).width>max){rows.push(line);line=''}
   line+=c
 }
 if(line)rows.push(line)
 return rows
}
function classFrame(canvas,r,s,time){
 const g=canvas.getContext('2d'),step=Math.min(2,Math.floor(time/6))
 g.fillStyle='#114e45';g.fillRect(0,0,960,540)
 if(r.canvas){
   const scale=Math.min(314/r.canvas.width,430/r.canvas.height)
   const w=r.canvas.width*scale,h=r.canvas.height*scale
   g.drawImage(r.canvas,30+(314-w)/2,(520-h)/2,w,h)
 }
 g.fillStyle='#b2ecd6';g.font='22px sans-serif'
 g.fillText(r.book.name.slice(0,28)+' · '+r.num+'쪽',374,61,550)
 g.font='bold 34px sans-serif';g.fillStyle='#ffda83'
 const header=['함께 읽어요','빈칸을 채워 보세요','정답을 확인해요'][step]
 g.fillText(header,374,124)
 const body=step===1?s.question:s.sentence
 let rows=[]
 for(let size=34;size>=18;size-=2){
   g.font='bold '+size+'px sans-serif'
   rows=lessonLines(g,body,550)
   if(rows.length*size*1.4<286)break
 }
 g.fillStyle='#fff'
 rows.forEach((line,i)=>g.fillText(line,374,187+i*parseInt(g.font.match(/\d+/)[0])*1.4))
 if(step===2){g.fillStyle='#ffda83';g.font='bold 32px sans-serif';g.fillText('정답  '+s.word,374,484,540)}
 g.fillStyle='#ffda83';g.fillRect(0,530,960*time/18,10)
 return step
}
function runClass(record){
 const r=reader,c=el('clip'),status=el('pageStatus'),lesson=lessonParts(r.book.pages[r.num-1].text,r.part)
 stopClass(r)
 if(record){
   const type=window.MediaRecorder&&['video/webm;codecs=vp8','video/webm','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m))
   if(!type||!c.captureStream){status.textContent='Chrome 또는 Edge에서 영상 저장을 시도해 주세요.';return}
   const stream=c.captureStream(24),chunks=[],num=r.num
   try{
     const rec=r.rec=new MediaRecorder(stream,{mimeType:type})
     rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
     rec.onstop=()=>{
       stream.getTracks().forEach(t=>t.stop())
       if(rec.finished&&chunks.length){
         download('lesson-page-'+num+(type.includes('mp4')?'.mp4':'.webm'),new Blob(chunks,{type}))
         status.textContent='영상을 저장했어요.'
       }
     }
     rec.start()
   }catch{stream.getTracks().forEach(t=>t.stop());status.textContent='영상 저장을 시작하지 못했어요.';return}
 }
 r.talking=!record&&el('narrate').checked
 let prev=-1
 const start=performance.now()
 function frame(){
   const time=Math.min(18,(performance.now()-start)/1000)
   const step=classFrame(c,r,lesson,time)
   if(step!==prev&&r.talking){
     speechSynthesis.cancel()
     const u=new SpeechSynthesisUtterance([lesson.sentence,'빈칸에 들어갈 말을 떠올려 보세요.','정답은 '+lesson.word+'입니다.'][step])
     u.lang='ko-KR';speechSynthesis.speak(u)
   }
   prev=step;status.textContent=(record?'저장 중 · ':'')+Math.floor(time)+' / 18초'
   if(time<18)r.animation=requestAnimationFrame(frame)
   else if(record){r.rec.finished=true;r.rec.stop()}
 }
 frame()
}
