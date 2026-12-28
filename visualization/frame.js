// Each moving counter has a unique start and end position.
function paint(c,a,b,t){
 const g=c.getContext('2d'),fill=(x,y,w,h,r,color)=>{
   g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
 }
 function label(s,x,y,size,color='#fff'){
   g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px "Noto Sans CJK KR", "Malgun Gothic", sans-serif';g.fillText(s,x,y)
 }
 fill(0,0,960,540,0,'#114e45')
 label(t===1?'10 + '+(a+b-10)+' = '+(a+b):a+' + '+b+' = ?',480,109,64,'#ffdd94')
 function spot(i){return [143+(i%5)*69,226+Math.floor(i/5)*71]}
 function start(i){return [561+(i%5)*69,226+Math.floor(i/5)*71]}
 for(let i=0;i<10;i++) {
   for(const [x,y] of [spot(i),start(i)])fill(x-31,y-31,62,62,13,'#ffffff25')
 }
 function dot([x,y],color){
   g.fillStyle=color;g.beginPath();g.arc(x,y,24,0,Math.PI*2);g.fill()
 }
 for(let i=0;i<a;i++)dot(spot(i),'#97e1c6')
 for(let j=b-1;j>=0;j--){
   const [x,y]=start(j)
   const end=j<10-a?spot(a+j):start(j-(10-a))
   let k=Math.min(1,Math.max(0,(t-(j<10-a?0:.64))/(j<10-a?.64:.36)))
   k=k*k*(3-2*k)
   dot([x+(end[0]-x)*k,y+(end[1]-y)*k-54*Math.sin(Math.PI*k)],'#ffcf76')
 }
 label(t===1?'10':String(a),280,399,36,'#afe9d6')
 label(String(t===1?a+b-10:b),697,399,36,'#ffda91')
 label(t===1?'모두 '+(a+b)+'개예요.':t>0?'노란 구슬 '+(10-a)+'개를 왼쪽으로 옮겨요.':'왼쪽에 몇 칸이 비었을까요?',480,485,33)
}
function studio(){
 main.innerHTML=heading('수학 실험실','구슬을 옮기며 10이 되는 과정을 확인해 보세요.')+`
 <div class="grid"><section class="card"><div class="row"><h2>10을 만들어 더하기</h2><span class="badge">덧셈</span></div>
 <canvas id="board" width="960" height="540" aria-label="두 개의 열 칸 판으로 보는 덧셈"></canvas>
 <div class="flex"><button class="primary" onclick="moveDots()">구슬 옮기기</button><button onclick="resetBoard()">다시 놓기</button><button onclick="go('video')">영상 강의 보기 →</button></div></section>
 <aside class="card"><h2>숫자 바꿔 보기</h2>
 <label>왼쪽 구슬 <output id="aa"></output>개<input id="a" type="range" value="8" min="2" max="9" oninput="resetBoard()"></label>
 <label>오른쪽 구슬 <output id="bb"></output>개<input id="b" type="range" value="5" min="3" max="9" oninput="resetBoard()"></label>
 <div class="result" aria-live="polite" id="insight"></div></aside></div>`
 resetBoard()
}
function resetBoard(){
 cancelAnimationFrame(anim)
 const a=+el('a').value;el('b').min=11-a
 const b=+el('b').value
 el('aa').value=a;el('bb').value=b
 paint(el('board'),a,b,0)
 el('insight').textContent='10을 만들려면 '+a+'에 몇을 더해야 할까요?'
}
function moveDots(){
 resetBoard()
 const a=+el('a').value,b=+el('b').value,start=performance.now()
 function frame(now){
   const t=Math.max(0,Math.min(1,(now-start)/1600))
   paint(el('board'),a,b,t)
   if(t<1)anim=requestAnimationFrame(frame)
   else el('insight').textContent=`${b}개를 ${10-a}개와 ${a+b-10}개로 나눴어요. ${a} + ${b} = 10 + ${a+b-10} = ${a+b}이에요.`
 }
 anim=requestAnimationFrame(frame)
}
