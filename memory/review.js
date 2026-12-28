const bank=[
 ['수학','8 + 5는 얼마일까요?',['12','13','14'],1,'5를 2와 3으로 나눠 8에 2를 먼저 더해요.'],
 ['수학','13에서 5를 빼면 얼마일까요?',['8','7','9'],0,'3을 빼서 10을 만든 뒤 2를 더 빼요.'],
 ['수학','9 + 4에서 9를 10으로 만들려면 4에서 몇을 옮길까요?',['2','3','1'],2,'9에서 10까지는 한 칸이 비어 있어요.'],
 ['수학','긴 바늘이 6을 가리키면 몇 분일까요?',['6분','30분','60분'],1,'시계 한 바퀴는 60분, 반 바퀴는 30분이에요.'],
 ['국어','나무를 세는 말은 무엇일까요?',['그루','자루','대'],0,'나무는 그루, 연필은 자루, 자동차는 대라고 세어요.'],
 ['국어','연필 두 타스는 몇 자루일까요?',['12자루','20자루','24자루'],2,'한 타스가 열두 자루라서 두 타스는 스물네 자루예요.'],
 ['국어','맨 끝에 일어난 일을 알려 주는 말은 무엇일까요?',['먼저','마지막으로','그러고 나서'],1,'처음부터 순서대로 떠올려 보세요.'],
 ['과학','빛이 왼쪽에서 오면 물체의 그림자는 어느 쪽에 생길까요?',['오른쪽','왼쪽','위쪽'],0,'빛이 오는 쪽의 반대편에 그림자가 생겨요.'],
 ['과학','벽과 장난감을 고정하고 손전등을 장난감에 가까이 대면 벽의 그림자는?',['작아져요','사라져요','커져요'],2,'장난감에 가까울수록 더 넓게 빛을 가려요.']
]
function dateKey(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
function shiftDay(key,n){
 const d=new Date(key+'T12:00:00'); d.setDate(d.getDate()+n);return dateKey(d)
}
function review(history,today){
 const cards=bank.map((_,id)=>({id,stage:0,due:today,seen:false,errors:0}))
 for(const {id,ok,date} of history){
   const c=cards[id]
   c.seen=true; c.stage=ok?Math.min(5,c.stage+1):0
   if(!ok)c.errors++
   c.due=shiftDay(date,[1,1,3,7,14,30][c.stage])
 }
 return cards.sort((a,b)=>a.due.localeCompare(b.due)||Number(b.seen)-Number(a.seen)||a.id-b.id)
}
