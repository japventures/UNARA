import {preflight} from './office139.mjs'
import {parseItems,amount} from './amplify-records.mjs'
// Plain numeric cells only. Never evaluate formulas, links or macros.
export async function readEstimate(file){
 if(!file.name.toLowerCase().endsWith('.xlsx')||file.size>2500000)throw Error('Selecciona un libro .xlsx de hasta 2.5 MB.')
 await preflight(file)
 const buf=await file.arrayBuffer(),d=new DataView(buf)
 const num=i=>d.getUint32(i,true),short=i=>d.getUint16(i,true)
 let end=buf.byteLength-22
 while(end>0&&num(end)!==0x06054b50)end--
 let offset=num(end+16)
 const files=new Map()
 async function read(start,len,compression){
  const slice=new Blob([buf.slice(start,start+len)])
  const stream=compression?slice.stream().pipeThrough(new DecompressionStream('deflate-raw')):slice.stream()
  const reader=stream.getReader(),pieces=[]
  let size=0
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   if((size+=value.length)>1600000){await reader.cancel();throw Error('Hoja demasiado extensa.')}
   pieces.push(value)
  }
  const xml=await new Blob(pieces).text()
  if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Libro no admitido.')
  const doc=new DOMParser().parseFromString(xml,'application/xml')
  if(doc.querySelector('parsererror'))throw Error('XML no válido.')
  return doc
 }
 for(let n=0;n<short(end+10);n++){
  const name=new TextDecoder().decode(buf.slice(offset+46,offset+46+short(offset+28)))
  if(['xl/sharedStrings.xml','xl/worksheets/sheet1.xml'].includes(name)){
   const pos=num(offset+42)
   files.set(name,await read(pos+30+short(pos+26)+short(pos+28),num(offset+20),short(offset+10)))
  }
  offset+=46+short(offset+28)+short(offset+30)+short(offset+32)
 }
 const strings=Array.from(files.get('xl/sharedStrings.xml')?.querySelectorAll('si')||[],x=>x.textContent)
 const sheet=files.get('xl/worksheets/sheet1.xml')
 if(!sheet||sheet.querySelector('f'))throw Error('Usa valores en la primera hoja, sin fórmulas.')
 const lines=[]
 for(const row of sheet.querySelectorAll('row')){
  const cells=['','','','0','0']
  for(const c of row.querySelectorAll('c')){
   const col=/^([A-E])\d+$/.exec(c.getAttribute('r'))
   const raw=c.querySelector('v')?.textContent??c.querySelector('is')?.textContent??''
   if(!raw)continue
   const val=c.getAttribute('t')==='s'?strings[Number(raw)]:raw
   if(!col||typeof val!=='string'||/[|\n\r]/.test(val))throw Error('Usa solo las columnas A a E.')
   cells[col[1].charCodeAt(0)-65]=val.trim()
  }
  if(!cells.slice(0,3).some(Boolean)||(!lines.length&&/^concepto$/i.test(cells[0])&&!/^\d+$/.test(cells[1])))continue
  lines.push(cells.join(' | '))
 }
 const raw=lines.join('\n')
 amount(parseItems(raw,true))
 return raw
}
export function leadMap(doc,rows){
 const box=doc.createElement('figure')
 const node=(tag,attrs)=>{const n=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n}
 const map=node('svg',{viewBox:'0 0 720 230',role:'img','aria-label':'Posición relativa de las oportunidades con coordenadas'})
 const points=[]
 for(const x of rows){
  const raw=x.body.match(/^GPS\s+(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/im)
  if(raw&&Math.abs(+raw[1])<=90&&Math.abs(+raw[2])<=180)points.push({x:+raw[2],y:+raw[1],name:x.title})
 }
 const label=doc.createElement('figcaption')
 label.textContent='Ubicación relativa · '+points.length+' de '+rows.length+' con coordenadas. Para situar una oportunidad agrega una línea como GPS 29.76, -95.37 en la descripción.'
 box.append(label)
 if(!points.length)return box
 map.append(node('rect',{width:720,height:230,fill:'#edf5f4'}))
 for(let i=0;i<18;i++)map.append(node('path',{d:'M'+i*43+' 0v230 M0 '+i*43+'h720',stroke:'#dce7ea'}))
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
 const scale=Math.min(660/(maxX-minX||0.0001),178/(maxY-minY||0.0001))
 for(const [i,p]of points.entries()){
  const x=360+(p.x-(minX+maxX)/2)*scale,y=115-(p.y-(minY+maxY)/2)*scale
  const title=node('title',{});title.textContent=p.name
  const mark=node('circle',{cx:x,cy:y,r:11,fill:'#205687'});mark.append(title)
  const n=node('text',{x,y:y+4,'font-size':12,fill:'#fff','text-anchor':'middle'});n.textContent=String(i+1)
  map.append(mark,n)
 }
 const names=doc.createElement('p');names.textContent=points.map((p,i)=>(i+1)+' · '+p.name).join('     /     ')
 box.append(map,names);return box
}
