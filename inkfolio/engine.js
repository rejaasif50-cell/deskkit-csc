import m from './mupdf.js'
export function open(bytes){let d=m.Document.openDocument(bytes,'application/pdf');if(d.needsPassword())throw Error('Open an unlocked PDF first.');if(!d.countPages())throw Error('This PDF has no pages.');return d}
export function lines(p){
 let list=[],a,ok
 p.toStructuredText('preserve-whitespace').walk({
 beginLine(b,w,dir){a=null;ok=!w&&dir[0]>.9999},
 onChar(c,[x,y],f,s,q,col){
 if(!ok)return
 let name=f.getName(),color='#'+col.map(n=>Math.round(n*255).toString(16).padStart(2,'0')).join('')
 if(!a||a.name!==name||a.color!==color||Math.abs(a.s-s)>.1||x-a.end>s*.7||Math.abs(y-a.y)>1){
 a={name,color,x,y,s,top:q[1],bottom:q[5],end:q[2],text:'',font:f,bold:f.isBold(),italic:f.isItalic(),family:f.isMono()?'Courier':f.isSerif()?'Times':'Helvetica'};list.push(a)}
 a.end=Math.max(a.end,q[2]);a.text+=c
 }})
 return list.filter(a=>a.text.trim()&&a.end>a.x)
}
export function base(family,b,i){return family+(b?'-Bold':'')+(i?((b?'':'-')+(family==='Times'?'Italic':'Oblique')):!b&&family==='Times'?'-Roman':'')}
export function change(bytes,index,oldId,opt){
 let d=open(bytes),p=d.loadPage(index),old=lines(p)[oldId],obj=p.getObject()
 if(p.getAnnotations().some(a=>a.getType()==='Redact'))throw Error('Resolve pending redactions before editing this page.')
 let code='',font,ref
 if(opt.text){
 font=opt.custom||(!opt.family&&old?old.font:new m.Font(base(opt.family||'Helvetica',opt.bold,opt.italic)))
 let glyphs=Array.from(opt.text,c=>font.encodeCharacter(c.codePointAt(0)))
 if(glyphs.includes(0))throw Error('This font lacks some characters. Choose a different font or load a TTF.')
 let width=glyphs.reduce((v,g)=>v+font.advanceGlyph(g)*opt.s,0)
 let scale=opt.fit&&old&&width>0?Math.min(1,(old.end-old.x)/width):1
 if(opt.x+width*scale>p.getBounds()[2]+.1)throw Error('Text extends past the page. Reduce size or enable Fit.')
 try{ref=d.addFont(font)}catch{throw Error('Cannot embed this font. Choose another typeface.')}
 let rgb=opt.color.slice(1).match(/../g).map(v=>parseInt(v,16)/255)
 code='BT /InkF '+opt.s+' Tf '+rgb.join(' ')+' rg '+scale+' 0 0 -1 '+opt.x+' '+opt.y+' Tm <'+glyphs.map(g=>g.toString(16).padStart(4,'0')).join('')+'> Tj ET'
 }
 if(old){
 let ann=p.createAnnotation('Redact'),midx=old.y-old.s*.3
 ann.setRect([old.x+.02,midx-old.s*.08,old.end-.02,midx+old.s*.08]);p.applyRedactions(false,0,0,0)
 }
 if(code||opt.image||opt.shape){
 const copy=o=>{let n=d.newDictionary();if(o.isDictionary())o.forEach((v,k)=>n.put(k,v));return n}
 let res=copy(obj.getInheritable('Resources')),type=opt.image?'XObject':'Font',dict=copy(res.get(type)),id=1
 while(!dict.get('Ink'+id).isNull())id++
 if(opt.image){let im=new m.Image(opt.image);ref=d.addImage(im);code=opt.w+' 0 0 '+(-opt.h)+' '+opt.x+' '+(opt.y+opt.h)+' cm /InkF Do'}
 if(opt.shape){code=opt.color.slice(1).match(/../g).map(v=>parseInt(v,16)/255).join(' ')+' rg '+[opt.x,opt.y,opt.w,opt.h].join(' ')+' re f'}
 if(ref){dict.put('Ink'+id,ref);res.put(type,dict);obj.put('Resources',res)}
 let contents=obj.get('Contents'),arr=d.newArray()
 arr.push(d.addStream('q\n',{}));if(contents.isArray())contents.forEach(v=>arr.push(v));else if(!contents.isNull())arr.push(contents)
 arr.push(d.addStream('\nQ q '+m.Matrix.invert(p.getTransform()).map(n=>n.toFixed(7)).join(' ')+' cm '+code.replace('/InkF','/Ink'+id)+' Q\n',{}));obj.put('Contents',arr)
 }
 return d.saveToBuffer('garbage=3,compress').asUint8Array().slice()
}
