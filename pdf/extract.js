// Words in a row stay together. Wide gaps indicate potential column breaks.
function groupPage(items){
 const rows=[]
 for(const it of items){
   if(!it.str?.trim())continue
   const x=it.transform[4],y=it.transform[5],h=Math.max(4,Math.abs(it.height||it.transform[3]))
   let row=rows.find(r=>Math.abs(r.y-y)<Math.min(r.h,h)*.42)
   if(!row){row={y,h,words:[]};rows.push(row)}
   row.words.push({x,end:x+it.width,s:it.str})
 }
 const lines=rows.sort((a,b)=>b.y-a.y).map(r=>{
   let end=0,s=''
   for(const w of r.words.sort((a,b)=>a.x-b.x)){
     const gap=w.x-end
     s+=(s?(gap>r.h*1.35?'\t':gap>r.h*.13?' ':''):'')+w.s
     end=w.end
   }
   return s.trim()
 })
 return {text:lines.join('\n'),table:lines.filter(s=>s.includes('\t')).join('\n')}
}
function regions(ops,codes,view){
 const boxes=[],stack=[]
 let m=view.transform.slice()
 for(let i=0;i<ops.fnArray.length;i++){
   const op=ops.fnArray[i],v=ops.argsArray[i]
   if(op===codes.save)stack.push(m.slice())
   if(op===codes.restore&&stack.length)m=stack.pop()
   if(op===codes.transform){
     const [a,b,c,d,e,f]=m,[p,q,r,s,x,y]=v
     m=[a*p+c*q,b*p+d*q,a*r+c*s,b*r+d*s,a*x+c*y+e,b*x+d*y+f]
   }
   if(op===codes.paintImageXObject||op===codes.paintInlineImageXObject){
     const [a,b,c,d,e,f]=m
     const x=Math.max(0,e+Math.min(0,a)+Math.min(0,c)),y=Math.max(0,f+Math.min(0,b)+Math.min(0,d))
     const width=Math.min(view.width,e+Math.max(0,a)+Math.max(0,c))-x
     const height=Math.min(view.height,f+Math.max(0,b)+Math.max(0,d))-y
     if(width>8&&height>8)boxes.push([x/view.width,y/view.height,width/view.width,height/view.height])
   }
 }
 return boxes
}
function snippets(text){
 const clean=text.replace(/[\t ]+/g,' ').trim()
 const parts=clean.split(/(?<=[.!?。])\s+|\n+/).map(t=>t.trim()).filter(Boolean)
 return (parts.filter(t=>t.length>=10).length?parts.filter(t=>t.length>=10):parts).slice(0,60)
}
function lessonParts(text,n=0){
 const parts=snippets(text)
 if(!parts.length)return null
 const sentence=parts[n%parts.length].slice(0,145)
 const tokens=sentence.match(/[0-9]+(?:\.[0-9]+)?|[가-힣]{2,}|[A-Za-z]{2,}/g)||[]
 const word=tokens.find(s=>/^[0-9]/.test(s))||tokens.find(s=>s.length>=3)||tokens[0]||sentence[0]
 const question=sentence.split(word).join('▢▢')
 return {sentence,word,question,parts,count:parts.length}
}
function pdfDocs(records){
 return records.flatMap(book=>book.pages.map((p,i)=>({
   name:book.name+' · '+(i+1)+'쪽',bookId:book.id,page:i+1,
   body:p.text.replace(/^#/gm,'＃').replace(/\n/g,' ').trim()
 })))
}
