const captions=[
 [0,'여덟에 다섯을 더해 볼까요?'],
 [4,'왼쪽의 빈칸 두 개를 찾아보세요.'],
 [8,'다섯 개 중 두 개를 왼쪽으로 옮겨요.'],
 [13,'열 개와 세 개가 되었어요.'],
 [17,'더하면 열세 개예요. 잘했어요!']
]
const duration=22
function lessonFrame(canvas,time){
 paint(canvas,8,5,Math.max(0,Math.min(1,(time-8)/5)))
 return captions.filter(([at])=>at<=time).at(-1)[1]
}
let recorder=null,playing=false,spoken=''
function stopLesson(){
 cancelAnimationFrame(anim);playing=false
 if(spoken)window.speechSynthesis?.cancel()
 spoken=''
 if(recorder?.state==='recording')recorder.stop()
}
function video(){
 main.innerHTML=heading('영상 강의','수학 · 10을 만들어 더하기')+`<div class="grid">
 <section class="card"><h2>8 + 5, 열 칸 판으로 풀어요</h2>
 <canvas width="960" height="540" id="movie" aria-label="구슬 이동을 보여 주는 애니메이션"></canvas>
 <h3 id="caption"></h3><input id="scrub" aria-label="재생 위치" type="range" value="0" min="0" step="0.01" max="22" oninput="pauseMovie();drawMovie(+this.value)">
 <div class="row"><button class="primary" id="play" onclick="playMovie()">▶ 재생</button><span id="timer"></span><button onclick="pauseMovie();drawMovie(0)" id="rewind">처음으로</button></div>
 <label class="flex"><input style="width:auto;margin:0" type="checkbox" id="voice" ${'speechSynthesis' in window?'':'disabled'}> 기기 음성으로 읽기</label>
 <button id="record" onclick="recordMovie()">영상 저장 · 무음</button> ${location.protocol==="https:"&&location.hostname==="jflakeee.github.io"?'<a class="button" href="./video/ten-frame.mp4" download>MP4 받기</a>':""}<p class="sub" id="recInfo">저장할 때는 이 화면을 22초 동안 유지해 주세요.</p></section>
 <aside class="card"><h2>강의 순서</h2>${captions.map(([sec,line])=>`<div class="task"><button class="text seek" onclick="pauseMovie();drawMovie(${sec})">0:${String(sec).padStart(2,'0')}</button><span>${line}</span></div>`).join('')}<div class="task"><button onclick="go('studio')">직접 해 보기 →</button></div></aside></div>`
 drawMovie(0)
 if(!window.MediaRecorder||!el('movie').captureStream){
   el('record').disabled=true;el('recInfo').textContent='이 브라우저는 영상 저장을 지원하지 않아요.'
 }
}
function drawMovie(t){
 const line=lessonFrame(el('movie'),t)
 el('scrub').value=t;el('caption').textContent=line
 el('timer').textContent='0:'+String(Math.floor(t)).padStart(2,'0')+' / 0:22'
 if(playing&&el('voice').checked&&spoken!==line){
   spoken=line
   const u=new SpeechSynthesisUtterance(line);u.lang='ko-KR';u.rate=0.94
   speechSynthesis.speak(u)
 }
}
function pauseMovie(){
 stopLesson();el('play').textContent='▶ 재생'
}
function playMovie(){
 if(playing)return pauseMovie()
 const t=+el('scrub').value, start=performance.now()-(t>=duration?0:t*1000)
 playing=true;el('play').textContent='Ⅱ 일시 정지'
 function step(){
   const time=Math.min(duration,(performance.now()-start)/1000)
   drawMovie(time)
   if(time<duration)anim=requestAnimationFrame(step)
   else pauseMovie()
 }
 step()
}
function recordMovie(){
 pauseMovie()
 const canvas=el('movie'),stream=canvas.captureStream(25),data=[]
 try{
  const type=['video/webm;codecs=vp8','video/webm','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m))
  if(!type)throw Error()
  const rec=recorder=new MediaRecorder(stream,{mimeType:type})
  const controls=[...document.querySelectorAll('#play,#rewind,#scrub,#record,.seek')]
  rec.ondataavailable=e=>{if(e.data.size)data.push(e.data)}
  rec.onstop=()=>{
    stream.getTracks().forEach(t=>t.stop())
    controls.forEach(x=>x.disabled=false)
    if(!canvas.isConnected)return
    if(+el('scrub').value===duration&&data.length){
      download('lesson.'+(type.includes('mp4')?'mp4':'webm'),new Blob(data,{type}))
      el('recInfo').textContent='영상 파일을 만들었어요.'
    }else el('recInfo').textContent='저장이 중단됐어요. 다시 시도하세요.'
  }
  rec.start();controls.forEach(x=>x.disabled=true)
  el('recInfo').textContent='영상을 만드는 중이에요. 화면을 유지해 주세요.'
  drawMovie(0);playMovie()
 }catch{
  stream.getTracks().forEach(t=>t.stop());notify('이 브라우저에서는 영상을 저장할 수 없어요.')
 }
}
