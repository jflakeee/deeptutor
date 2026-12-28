const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const scope={TextEncoder}
vm.createContext(scope)
for(const file of ['rag/search','memory/review','calendar/events','visualization/frame','video/lesson'])
 vm.runInContext(fs.readFileSync(file+'.js','utf8'),scope)
const docs=fs.readdirSync('knowledge').filter(n=>n.endsWith('.md')).map(name=>({name,body:fs.readFileSync('knowledge/'+name,'utf8')}))
const search=scope.indexDocs(docs)
for(const [q,src] of [['연필 한 타스','units.md'],['그림자는 어떻게 생겨요','shadows.md'],['긴 바늘','clock.md'],['10을 만들어 더하기','add.md']]){
 const hits=search(q)
 assert.equal(hits[0].name,src)
 assert.ok(scope.tutorPrompt(q,hits).includes(hits[0].body))
}
assert.ok(search('연필 한 타스').every(hit=>hit.name==='units.md'))
assert.equal(search('zzzzxxx').length,0)
const h=[{id:0,ok:true,date:'2028-02-28'},{id:0,ok:true,date:'2028-02-29'}]
const next=()=>scope.review(h,'2028-02-28').find(c=>!c.id).due
assert.equal(next(),'2028-03-03')
h.push({id:0,ok:false,date:'2028-12-31'})
assert.equal(next(),'2029-01-01')
const file=scope.ics([{id:'unit',date:'2028-02-29',time:'20:30',title:'수학,복습;'+('문제'.repeat(30))}])
assert.ok(file.includes('DTSTART:20280229T203000'))
assert.ok(file.includes('수학\\,복습\\;'))
assert.ok(file.split('\r\n').every(s=>Buffer.byteLength(s)<=75))
const canvas={getContext:()=>new Proxy({},{get:(o,k)=>o[k]||(()=>{})})}
for (let i=0;i<=22;i++)assert.ok(scope.lessonFrame(canvas,i))
assert.ok(scope.lessonFrame(canvas,22).includes('열세'))
console.log('Search, citations, review intervals, calendar folding and lesson timeline passed.')

