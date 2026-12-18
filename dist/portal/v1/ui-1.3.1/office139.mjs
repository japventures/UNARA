export const office={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}
export async function preflight(file){
 const ext=file.name.split('.').pop().toLowerCase()
 if(!Object.hasOwn(office,ext)&&!Object.values(office).includes(file.type))return
 const fail=()=>{throw Error('Revisa el formato de Word o Excel. No se admiten archivos con macros, dañados o cifrados.')}
 if(office[ext]!==file.type||file.size<22||file.size>10485760)fail()
 const buf=new Uint8Array(await file.arrayBuffer()),d=new DataView(buf.buffer)
 const u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true)
 let pos=buf.length-22
 while(pos>=0&&pos>buf.length-65558&&u32(pos)!==0x06054b50)pos--
 if(pos<0||u32(pos)!==0x06054b50||u16(pos+4)||u16(pos+6)||pos+22+u16(pos+20)!==buf.length)fail()
 const names=new Set(),count=u16(pos+10)
 let i=u32(pos+16),size=0
 if(count>5000||i+u32(pos+12)!==pos)fail()
 for(let n=0;n<count;n++){
  if(i+46>pos||u32(i)!==0x02014b50||u16(i+8)&1||![0,8].includes(u16(i+10)))fail()
  const len=u16(i+28),k=u32(i+42)
  if(k+30>i||u32(k)!==0x04034b50||u16(k+6)&1||u16(k+26)!==len||k+30+len+u16(k+28)+u32(i+20)>i)fail()
  const decode=j=>new TextDecoder().decode(buf.subarray(j,j+len)),name=decode(i+46)
  if(name!==decode(k+30)||names.has(name)||/vbaProject|\.bin$|(^|\/)\.\.|^\/|\\/i.test(name))fail()
  names.add(name);size+=u32(i+24)
  i+=46+len+u16(i+30)+u16(i+32)
 }
 if(i!==pos||size>104857600||!names.has('[Content_Types].xml')||!names.has(ext==='docx'?'word/document.xml':'xl/workbook.xml'))fail()
}