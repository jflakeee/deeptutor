function ics(items){
 const esc=t=>t.replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll(',','\\,').replace(/\r?\n/g,'\\n')
 const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//DeepTutor//Study//KO','CALSCALE:GREGORIAN']
 for(const item of items){
   const start=item.date.replaceAll('-','')+'T'+item.time.replace(':','')+'00'
   lines.push('BEGIN:VEVENT','UID:'+item.id+'@study.local','DTSTAMP:'+stamp,'DTSTART:'+start,'DURATION:PT20M','SUMMARY:'+esc(item.title),'END:VEVENT')
 }
 return lines.concat('END:VCALENDAR','').map(s=>{
   let out='',size=0
   for(const c of s){
     const n=new TextEncoder().encode(c).length
     if(size+n>75){out+='\r\n ';size=1}
     out+=c;size+=n
   }
   return out
 }).join('\r\n')
}
