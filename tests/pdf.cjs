const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const scope={crypto:require('node:crypto').webcrypto,Blob,TextDecoder,TextEncoder,btoa,atob,URL,location:{href:'https://sample.github.io/study/#library'}}
vm.createContext(scope)
for(const path of ['pdf/extract.js','pdf/backup.js','rag/search.js'])vm.runInContext(fs.readFileSync(path,'utf8'),scope)
assert.equal(scope.archiveLink('upload'),'https://github.com/sample/study_private/upload/main/books')
const cell=(str,x)=>({str,width:15,height:10,transform:[1,0,0,1,x,30]})
assert.equal(scope.groupPage([cell('이름',5),cell('공책',100)]).table,'이름\t공책')
const book={name:'연습.pdf',id:'example',pages:['도서관에 갑니다.','나무에서 열매가 자랍니다.'].map(text=>({text,table:'',boxes:[]}))}
const hits=scope.indexDocs(scope.pdfDocs([book]))('열매')
assert.equal(hits[0].page,2)
assert.ok(scope.tutorPrompt('열매',hits).includes('연습.pdf · 2쪽'))
assert.ok(scope.lessonParts(book.pages[1].text).question.includes('▢'))
;(async()=>{
 for(const size of [3,800000]){
  const raw=new Blob(['%PDF-',new Uint8Array(size)])
  const data=await scope.seal(book,raw,'fixture-pass')
  assert.equal(await data.slice(0,8).text(),size===3?'DTBOOK2\n':'DTBOOK1\n')
  const result=await scope.unseal(data,'fixture-pass')
  assert.equal(result.pages[1].text,book.pages[1].text)
  assert.deepEqual(Buffer.from(await raw.arrayBuffer()),Buffer.from(await result.original.arrayBuffer()))
  await assert.rejects(()=>scope.unseal(data,'wrong passphrase'))
 }
 console.log('Page citations, table extraction, quiz and two backup formats passed')
})().catch(e=>{console.error(e);process.exitCode=1})
