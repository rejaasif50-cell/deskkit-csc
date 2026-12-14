const tools=[],add=(cat,name,desc,fields,run,icon)=>tools.push({cat,name,desc,fields,run,icon,id:tools.length})
const check=(ok,msg='Check your input and try again.')=>{if(!ok)throw Error(msg)}
const fmt=n=>{check(Number.isFinite(n));return String(+n.toPrecision(12))}
const photo='Photos',pdf='PDF tools',cash='Shop & billing',data='Lists & Excel',txt='Text tools',dates='Dates',qr='QR codes',printCat='Print & forms'
const file='@Photo',blob=(b,name,info='')=>({b,name,info})
const canvas=(w,h)=>{check(w>0&&h>0&&w*h<32000000&&w<=16000&&h<=16000,'Choose smaller positive dimensions.');let c=document.createElement('canvas');c.width=w;c.height=h;return c}
async function imageJob(f,w,h,kb=0,mode='jpg',effect='none'){
 let im=await createImageBitmap(f)
 if(mode==='info')return im.width+' × '+im.height+' px • '+(f.size/1024).toFixed(2)+' KB • '+f.type
 let side=mode==='90'||mode==='270',c=canvas(w||(side?im.height:im.width),h||(side?im.width:im.height)),x=c.getContext('2d')
 x.fillStyle='white';if(mode==='jpg')x.fillRect(0,0,c.width,c.height)
 x.translate(c.width/2,c.height/2);if(+mode)x.rotate(+mode*Math.PI/180);if(mode==='mirror')x.scale(-1,1)
 x.filter=effect
 let s=Math.max((side?c.height:c.width)/im.width,(side?c.width:c.height)/im.height)
 x.drawImage(im,-im.width*s/2,-im.height*s/2,im.width*s,im.height*s);im.close()
 let ext=['png','webp'].includes(mode)?mode:'jpg',encode=q=>new Promise(r=>c.toBlob(r,ext==='jpg'?'image/jpeg':'image/'+ext,q))
 let b=await encode(.95)
 if(kb){check(kb>=1);let lo=.01,hi=.95
 if(b.size>kb*1024){b=await encode(lo);check(b.size<=kb*1024,'Target too small. Resize to fewer pixels first.')
 for(let i=0;i<9;i++){let q=(lo+hi)/2,v=await encode(q);if(v.size<=kb*1024){lo=q;b=v}else hi=q}}}
 return blob(b,'photo.'+ext,c.width+' × '+c.height+' px • '+(b.size/1024).toFixed(2)+' KB')
}
add(photo,'Compress photo','Set a maximum JPG size in KB',[file,'Maximum KB=50'],(f,k)=>{check(k>0);return imageJob(f,0,0,k)},'Shrink')
add(photo,'Passport photo sheet','35 × 45 mm copies on A4',[file,'Copies=8'],async(f,n)=>{
 check(Number.isInteger(n)&&n>=1&&n<=30,'Enter 1 to 30 copies.')
 const pic=await imageJob(f,413,531),im=await createImageBitmap(pic.b),c=canvas(2480,3508),x=c.getContext('2d')
 x.fillStyle='white';x.fillRect(0,0,2480,3508)
 for(let i=0;i<n;i++){let a=140+i%5*445,b=75+Math.floor(i/5)*560;x.drawImage(im,a,b);x.strokeRect(a,b,413,531)}
 return makePDF([await new Promise(r=>c.toBlob(r,'image/jpeg',.97))],true)
},'Printer')
async function library(key,url){
 if(!window[key])await new Promise((resolve,reject)=>{let s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/'+url;s.onload=resolve;s.onerror=()=>reject(Error('Cannot load library. Check internet and retry.'));document.head.append(s)})
 return window[key]
}
const pdfLib=()=>library('PDFLib','pdf-lib@1.17.1/dist/pdf-lib.min.js')
async function makePDF(fs,full=false){
 let doc=await (await pdfLib()).PDFDocument.create()
 for(let f of fs){let jpg=full?f:(await imageJob(f)).b,p=await doc.embedJpg(await jpg.arrayBuffer()),page=doc.addPage([595.28,841.89]),{width,height}=p.scaleToFit(full?595.28:555,full?841.89:801);page.drawImage(p,{width,height,x:(595.28-width)/2,y:(841.89-height)/2})}
 return blob(new Blob([await doc.save()],{type:'application/pdf'}),'photos.pdf','A4 • Print at actual size')
}
add(pdf,'Images to PDF','Combine photos into A4 pages',['*Photos'],fs=>makePDF(fs),'FileImage')
for(let op of ['Merge','Extract pages','Remove pages','Reverse','Odd pages','Even pages','Rotate right','Rotate left','Rotate 180°','Page count','Number pages','Duplicate pages','Rebuild pages','Page sizes']){
 let range=['Extract pages','Remove pages'].includes(op)
 add(pdf,op+' • PDF',op==='Merge'?'Join PDFs in selection order':range?'Enter pages like 1,3-5':'Process an unlocked PDF',[op==='Merge'?'*PDF files':'@PDF',...(range?[':Pages']:[])],async(input,str)=>{
 let {PDFDocument,degrees}=await pdfLib(),out=await PDFDocument.create()
 if(op==='Merge')check(input.length>1,'Choose at least two PDFs.')
 for(let f of op==='Merge'?input:[input]){
 let doc=await PDFDocument.load(await f.arrayBuffer()),ids=doc.getPageIndices()
 if(op==='Page count')return ids.length+' pages'
 if(op==='Page sizes')return doc.getPages().map((p,i)=>(i+1)+'. '+[p.getWidth(),p.getHeight()].map(x=>(x*25.4/72).toFixed(1)).join(' × ')+' mm').join('\n')
 if(range){let a=[];for(let chunk of str.split(',')){let [l,h=l]=chunk.trim().split('-').map(Number);check(/^\d+(-\d+)?$/.test(chunk.trim())&&l>=1&&h<=ids.length&&l<=h,'Incorrect page range.');for(let i=l;i<=h;i++)a.push(i-1)}ids=op.startsWith('Remove')?ids.filter(i=>!a.includes(i)):a}
 if(op==='Reverse')ids.reverse()
 if(/^(Odd|Even)/.test(op))ids=ids.filter(i=>i%2===+op.startsWith('Even'))
 if(op==='Duplicate pages')ids=ids.flatMap(i=>[i,i])
 check(ids.length,'No pages left.')
 for(let p of await out.copyPages(doc,ids)){out.addPage(p)
 if(op.startsWith('Rotate'))p.setRotation(degrees((p.getRotation().angle+(op.endsWith('left')?270:op.endsWith('right')?90:180))%360))
 if(op==='Number pages')p.drawText(String(out.getPageCount()),{x:p.getWidth()/2,y:18,size:11})}
 }
 return blob(new Blob([await out.save()],{type:'application/pdf'}),'result.pdf',out.getPageCount()+' pages • Review before use')
 },op==='Merge'?'Files':range?'Scissors':'FileText')
}
add(dates,'Age calculator','Years, months and days from DOB',['~Date of birth','~As of'],(a,b)=>{
 check(b>=a,'Check date order.');let months=(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth()
 function plus(m){let y=a.getUTCFullYear(),k=a.getUTCMonth()+m;return new Date(Date.UTC(y,k,Math.min(a.getUTCDate(),new Date(Date.UTC(y,k+1,0)).getUTCDate())))}
 if(plus(months)>b)months--
 return Math.floor(months/12)+' years, '+months%12+' months, '+(b-plus(months))/86400000+' days'
})
add(cash,'Service receipt','Print a customer bill or save PDF',[':Shop name',':Customer',':Service','Quantity=1','Rate ₹','Paid ₹=0'],(s,c,v,n,r,p)=>{
check(n>0&&r>=0&&p>=0);return s+'\nSERVICE RECEIPT     '+new Date().toLocaleDateString('en-IN')+'\n\nCustomer   '+c+'\nService   '+v+'\n'+n+' × ₹'+r.toFixed(2)+'\n\nTotal   ₹'+(n*r).toFixed(2)+'\nPaid   ₹'+p.toFixed(2)+'\nBalance   ₹'+(n*r-p).toFixed(2)+'\n\nThank you!'},'Receipt')
for(let [name,fields,fn] of [
 ['QR generator',['#Text or URL'],s=>s],['Phone QR',[':Phone'],s=>'tel:'+s],['Email QR',[':Email',':Subject'],(s,t)=>'mailto:'+s+'?subject='+encodeURIComponent(t)],['SMS QR',[':Phone',':Message'],(s,t)=>'SMSTO:'+s+':'+t],['WhatsApp QR',[':Number with country code'],s=>'https://wa.me/'+s.replace(/\D/g,'')],['Wi-Fi QR',[':SSID',':Password'],(s,p)=>'WIFI:T:WPA;S:'+escapeQR(s)+';P:'+escapeQR(p)+';;'],['Contact QR',[':Full name',':Phone',':Email'],(n,p,e)=>'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:'+n+'\r\nTEL:'+p+'\r\nEMAIL:'+e+'\r\nEND:VCARD']]){
 add(qr,name,name==='QR generator'?'Turn text or a link into a QR':'Create a printable PNG',fields,async(...args)=>{
 let Q=await library('qrcode','qrcode-generator@1.4.4/qrcode.js');Q.stringToBytes=s=>Array.from(new TextEncoder().encode(s));let code=Q(0,'M');code.addData(fn(...args));code.make()
 let n=code.getModuleCount(),c=canvas((n+8)*8,(n+8)*8),x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.fillStyle='black';for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(code.isDark(i,j))x.fillRect((j+4)*8,(i+4)*8,8,8)
 return blob(await new Promise(r=>c.toBlob(r)),'qr.png','Scan to verify before sharing.')
 })
}
function escapeQR(s){return s.replace(/[\\;,:"]/g,'\\$&')}
add(photo,'Signature resizer','Fit a signature on white, no crop',[file,'Width px=140','Height px=60'],async(f,w,h)=>{
 let im=await createImageBitmap(f),s=Math.min(w/im.width,h/im.height),c=canvas(w,h),x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,w,h);x.drawImage(im,(w-im.width*s)/2,(h-im.height*s)/2,im.width*s,im.height*s)
 return blob(await new Promise(r=>c.toBlob(r,'image/jpeg',.96)),'signature.jpg')},'Signature')
add(photo,'Photo resizer','Centre crop to exact pixels',[file,'Width px=413','Height px=531'],(f,w,h)=>{check(w>0&&h>0);return imageJob(f,w,h)},'Crop')
for(let [n,m,e] of [['JPG converter','jpg'],['PNG converter','png'],['WebP converter','webp'],['Mirror photo','mirror'],['Rotate right','90'],['Rotate left','270'],['Upside down','180'],['Image details','info'],['Grayscale','jpg','grayscale(1)'],['Scan contrast','jpg','grayscale(1) contrast(1.7)'],['Brighten','jpg','brightness(1.2)'],['Darken','jpg','brightness(.8)'],['Invert colours','jpg','invert(1)'],['Sepia','jpg','sepia(1)']])add(photo,n,'Choose an image from your device',[file],f=>imageJob(f,0,0,0,m,e))

const lines=s=>s.split(/\r?\n/).filter(x=>x.trim()),join=a=>a.join('\n'),nums=s=>s.trim().split(/[\s,]+/).map(x=>{check(isFinite(+x));return +x})
add(data,'Excel row search','Find a name or job card digits',['#Paste Excel rows',':Name or digits'],(s,q)=>join(lines(s).filter(l=>l.toLowerCase().includes(q.trim().toLowerCase())))||'No matches','Search')
const rx={Mobile:/(?<!\d)(?:\+?91[ -]?)?([6-9]\d{9})(?!\d)/g,Email:/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,PAN:/\b[A-Z]{5}\d{4}[A-Z]\b/gi,IFSC:/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,PIN:/\b[1-9]\d{5}\b/g,URL:/https?:\/\/[^\s]+/gi,Date:/\b\d{1,2}[/-]\d{1,2}[/-]\d{4}\b/g}
for(let [n,r] of Object.entries(rx)){
 add(data,'Extract '+n,'Find unique matches by format',['#Paste text'],s=>join([...new Set(Array.from(s.matchAll(r),m=>m[1]||m[0]))])||'No matches','ListFilter')
 add(data,'Mask '+n,'Replace matching values with ****',['#Paste text'],s=>s.replace(r,'****'))
}
for(let [n,f] of Object.entries({
 'Remove duplicates':a=>[...new Set(a)],'Duplicates only':a=>[...new Set(a.filter((v,i)=>a.indexOf(v)!==i))],
 'Sort A–Z':a=>a.sort((x,y)=>x.localeCompare(y)),'Sort Z–A':a=>a.sort((x,y)=>y.localeCompare(x)),
 'Natural sort':a=>a.sort((x,y)=>x.localeCompare(y,'en',{numeric:true})),
 'Reverse rows':a=>a.reverse(),'Number rows':a=>a.map((s,i)=>(i+1)+'. '+s),'Count rows':a=>[a.length],
 'Trim rows':a=>a.map(x=>x.trim()),'Join with commas':a=>[a.join(', ')],'Join with semicolons':a=>[a.join('; ')],
 'Split comma list':a=>a.flatMap(x=>x.split(/,\s*/)),'Split semicolon list':a=>a.flatMap(x=>x.split(/;\s*/)),
 'Frequency table':a=>{let m=new Map;for(let x of a)m.set(x,(m.get(x)||0)+1);return [...m].map(([x,c])=>x+'\t'+c)},
 'Transpose Excel':a=>{let b=a.map(l=>l.split('\t'));return Array.from({length:Math.max(...b.map(x=>x.length))},(_,i)=>b.map(r=>r[i]||'').join('\t'))},
 'Excel to CSV':a=>a.map(l=>l.split('\t').map(x=>'"'+x.replaceAll('"','""')+'"').join(',')),
 'First names':a=>a.map(x=>x.trim().split(/\s+/)[0]),'Last names':a=>a.map(x=>x.trim().split(/\s+/).at(-1))
}))add(data,n,'Process one entry per line',['#Paste rows'],s=>join(f(lines(s)))||'No results')
for(let [n,field,f] of [
 ['Add prefix',':Prefix',(x,v)=>v+x],['Add suffix',':Suffix',(x,v)=>x+v],['Last digits','Characters=5',(x,v)=>x.slice(-v)],['First characters','Characters=5',(x,v)=>x.slice(0,v)],['Zero padding','Length=6',(x,v)=>x.padStart(v,'0')],['Excel column','Column number=1',(x,v)=>x.split('\t')[v-1]||'']
])add(data,n,'Apply to each row',['#Paste rows',field],(s,v)=>{if(typeof v==='number')check(v>0&&v<=1000&&Number.isInteger(v));return join(lines(s).map(x=>f(x,v)))})
add(data,'Serial numbers','Generate a sequence with leading zeros',['Start=1','End=100','Digits=4'],(a,b,d)=>{check([a,b,d].every(Number.isSafeInteger)&&a>=0&&b>=a&&b-a<100000&&d<=20&&d>0,'Use up to 100,000 rows and 20 digits.');return join(Array.from({length:b-a+1},(_,i)=>String(i+a).padStart(d,'0')))})
const digits=(s,z)=>s.replace(/[0-9০-৯०-९]/g,c=>String.fromCharCode(z+(c.charCodeAt(0)-(c<'০'?(c<'०'?48:2406):2534))))
for(let [name,f] of Object.entries({
 Uppercase:s=>s.toUpperCase(),Lowercase:s=>s.toLowerCase(),'Title case':s=>s.toLowerCase().replace(/(^|\s)\p{L}/gu,c=>c.toUpperCase()),'Word count':s=>s.trim().split(/\s+/).length,'Character count':s=>Array.from(s).length,'Remove spaces':s=>s.replace(/\s/g,''),'Clean spacing':s=>s.trim().replace(/\s+/g,' '),'Digits only':s=>digits(s,48).replace(/\D/g,''),'Remove digits':s=>s.replace(/\p{N}/gu,''),'Remove punctuation':s=>s.replace(/\p{P}/gu,''),'English digits':s=>digits(s,48),'Bengali digits':s=>digits(s,2534),'Hindi digits':s=>digits(s,2406),'URL encode':encodeURIComponent,'URL decode':decodeURIComponent,'Format JSON':s=>JSON.stringify(JSON.parse(s),null,2),'Compact JSON':s=>JSON.stringify(JSON.parse(s)),'Base64 encode':s=>btoa(Array.from(new TextEncoder().encode(s),n=>String.fromCharCode(n)).join('')),'Base64 decode':s=>new TextDecoder().decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)))
}))add(txt,name,'Paste text, then copy or download',['#Text'],f)
add(txt,'Find and replace','Replace all exact matches',['#Text',':Find',':Replace with'],(s,a,b)=>s.replaceAll(a,()=>b))
for(let [name,fields,fn] of [
 ['GST add','Base price|GST %=18',(a,b)=>'Tax ₹'+(a*b/100).toFixed(2)+'\nTotal ₹'+(a+a*b/100).toFixed(2)],
 ['GST inclusive','Total|GST %=18',(a,b)=>'Base ₹'+(a/(1+b/100)).toFixed(2)+'\nTax ₹'+(a-a/(1+b/100)).toFixed(2)],
 ['Print cost','Pages|Copies=1|Price per page ₹=2',(a,b,c)=>a*b*c],
 ['Duplex sheets','Pages|Copies=1',(a,b)=>Math.ceil(a/2)*b],
 ['Lamination profit','Orders|Charge|Cost per order',(a,b,c)=>a*(b-c)],
 ['Commission','Transaction ₹|Rate %',(a,b)=>a*b/100],['Discount price','MRP|Discount %',(a,b)=>a*(1-b/100)],
 ['Percentage','Obtained|Total',(a,b)=>100*a/b],['Percentage change','Old|New',(a,b)=>100*(b-a)/a],
 ['Profit margin %','Cost|Selling price',(a,b)=>100*(b-a)/b],['Markup %','Cost|Selling price',(a,b)=>100*(b-a)/a],
 ['Balance due','Bill|Received',(a,b)=>a-b],['Cash change','Cash received|Bill',(a,b)=>a-b],
 ['Day closing','Opening cash|Cash in|Cash out',(a,b,c)=>a+b-c],
 ['EMI estimate','Principal|Annual %|Months',(a,b,n)=>{check(n>0);return b?a*b/1200/(1-(1+b/1200)**-n):a/n}],
 ['Simple interest','Principal|Annual %|Years',(a,b,c)=>a*b*c/100],
 ['Annual compound total','Principal|Annual %|Years',(a,b,c)=>a*(1+b/100)**c],
 ['Hourly charge','Minutes|Rate per hour',(a,b)=>a*b/60],['Split bill','Total|People',(a,b)=>a/b],
 ['Paper packs','Sheets|Sheets per pack=500',(a,b)=>Math.ceil(a/b)],
 ['Print pixels','Length mm|DPI=300',(a,b)=>Math.round(a*b/25.4)],
 ['Photo print mm','Pixels|DPI=300',(a,b)=>25.4*a/b],
 ['Rectangle area','Length|Width',(a,b)=>a*b],['Circle area','Radius',a=>Math.PI*a*a],['Triangle area','Base|Height',(a,b)=>a*b/2]
])add(cash,name,fields.replaceAll('|',' • ').replace(/=\d+/g,''),fields.split('|'),(...v)=>{check(v.every(x=>x>=0));let x=fn(...v);return typeof x==='number'?fmt(x):x},name.includes('GST')?'Percent':'Calculator')
for(let [name,f] of Object.entries({Sum:a=>a.reduce((x,y)=>x+y),Average:a=>a.reduce((x,y)=>x+y)/a.length,Minimum:a=>Math.min(...a),Maximum:a=>Math.max(...a),Median:a=>{a.sort((x,y)=>x-y);return (a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2}}))add(data,name,'Separate numbers with commas or spaces',['#Numbers'],s=>fmt(f(nums(s))))
add(dates,'Days between','Signed calendar day difference',['~From','~To'],(a,b)=>(b-a)/86400000+' days')
add(dates,'Add or subtract days','Use a negative value to go back',['~Start','Days=30'],(a,b)=>new Date(+a+b*86400000).toISOString().slice(0,10))
add(dates,'Weekday','Find the day of the week',['~Date'],a=>a.toLocaleDateString('en-IN',{weekday:'long',timeZone:'UTC'}))
for(let [name,fields] of Object.entries({'Address label':'Recipient|Full address|PIN code|Phone','Job ticket':'Shop|Job ID|Customer|Service|Due date|Notes','Quotation':'Business|Prepared for|Item details|Estimated price|Valid until','Leave application':'To|Applicant|Dates|Reason|Contact','Complaint letter':'To|Subject|Details|Requested action|Name and contact','Payment reminder':'Customer|Invoice no.|Amount due|Due date|Contact','Visitor slip':'Visitor|Purpose|Meeting with|Time','CV builder':'Name|Contact|Career objective|Education|Experience|Skills|Languages','Dispatch slip':'From|To|Contents|Tracking ID','Service checklist':'Customer|Documents received|Pending items|Next visit'})){
 let labels=fields.split('|');add(printCat,name,'Fill in, print or save as PDF',labels.map(x=>'#'+x),(...v)=>name.toUpperCase()+'\n'+new Date().toLocaleDateString('en-IN')+'\n\n'+labels.map((x,i)=>x+'\n'+v[i]).join('\n\n'))
}
const units={
 'Land area':{'sq ft':1,'sq metre':1/.09290304,'sq yard':9,decimal:435.6,'katha WB':720,'bigha WB':14400,acre:43560,hectare:10000/.09290304,'sq km':1e6/.09290304,'sq inch':1/144},
 Length:{mm:.001,cm:.01,metre:1,km:1000,inch:.0254,foot:.3048,yard:.9144,mile:1609.344},
 Weight:{mg:.000001,gram:.001,kg:1,quintal:100,tonne:1000,pound:.45359237,ounce:.45359237/16},
 'File size':{bit:.125,byte:1,KB:1000,MB:1e6,GB:1e9,TB:1e12,KiB:1024,MiB:1048576,GiB:1073741824},
 Time:{second:1,minute:60,hour:3600,day:86400,week:604800},
 Volume:{ml:.001,litre:1,'cubic metre':1000,'cubic foot':28.316846592,'US gallon':3.785411784,'UK gallon':4.54609},
 'Data rate':{Kbps:1,Mbps:1000,Gbps:1e6,'KB/s':8,'MB/s':8000,'GB/s':8e6},
 'Print length':{'pt':1,'pica':12,'CSS px':.75,'print mm':72/25.4,'print cm':72/2.54,'print inch':72}
}
for(let [group,u] of Object.entries(units))for(let a in u)for(let b in u)if(a!==b)add('Conversions',a+' → '+b,group+(group==='Land area'?' • 1 WB katha = 720 sq ft • decimal (sotok)':''),[a+'=1'],n=>fmt(n*u[a]/u[b])+' '+b,'Ruler')

