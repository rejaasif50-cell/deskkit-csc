import m from './mupdf.js'
import {open,lines,change} from './engine.js'
const $=id=>document.getElementById(id),mobile=()=>matchMedia('(max-width:850px)').matches
let doc,bytes,idx=0,items=[],chosen=-1,scale=1,mode='edit',image,custom,history=[],future=[],timer,serial=0,W,H
$('panel').onclick=()=>$('pages').hidden=!$('pages').hidden
const aside=document.querySelector('aside'),area=document.querySelector('article')
aside.id='pages';aside.hidden=mobile()
function msg(t){clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4200)}
function guard(fn){return async(...args)=>{try{await fn(...args)}catch(e){msg(e.message||'Could not process PDF.');console.error(e)}}}
function src(el,p,z){let pix=p.toPixmap(m.Matrix.scale(z,z),m.ColorSpace.DeviceRGB,false);let url=URL.createObjectURL(new Blob([pix.asPNG()],{type:'image/png'}));pix.destroy();if(el.src)URL.revokeObjectURL(el.src);el.src=url}
function load(data,name,sample=false){
 let next=open(data);next.loadPage(0).getBounds();doc=next;bytes=data;history=[];future=[];idx=0;$('filename').textContent=name
 $('count').textContent=doc.countPages();$('thumbs').replaceChildren();let token=++serial
 let observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting&&token===serial){thumb(+e.target.dataset.num);observer.unobserve(e.target)}}),{root:aside,rootMargin:'300px'})
 for(let n=0;n<doc.countPages();n++){
 let btn=document.createElement('button'),im=document.createElement('img');im.alt='Page '+(n+1);im.style.minHeight='60px';btn.append(im,String(n+1));btn.dataset.num=n;btn.onclick=guard(()=>{idx=n;render(true);if(mobile())aside.hidden=true});$('thumbs').append(btn);observer.observe(btn)}
 render(true);if(!mobile()&&sample)select(2)
}
function thumb(n){let p=doc.loadPage(n);src($('thumbs').children[n].firstChild,p,Math.min(224/p.getBounds()[2],340/p.getBounds()[3]))}
function render(reset=false){
 let p=doc.loadPage(idx);[,,W,H]=p.getBounds()
 if(reset){scale=Math.min(1.15,(area.clientWidth-(mobile()?28:60))/W);area.scrollTop=area.scrollLeft=0}
 items=lines(p);$('layer').replaceChildren()
 items.forEach((v,n)=>{let t=document.createElement('div');t.className='target';t.title=v.text
 Object.assign(t.style,{left:v.x/W*100+'%',top:v.top/H*100+'%',width:(v.end-v.x)/W*100+'%',height:(v.bottom-v.top)/H*100+'%'})
 t.onclick=e=>{if(mode==='edit'){e.stopPropagation();select(n);$('content').focus();$('content').select()}};$('layer').append(t)})
 document.querySelector('.current')?.classList.remove('current');$('thumbs').children[idx].className='current'
 $('undo').disabled=!history.length;$('redo').disabled=!future.length
 zoom(scale);clear()
 if(!items.length)msg('No horizontal text detected. For scans use Shape to cover an area, then Add text.')
}
function zoom(z){scale=Math.max(.015,Math.min(6,z));$('zoom').textContent=Math.round(scale*100)+'%';$('sheet').style.width=W*scale+'px';$('sheet').style.height=H*scale+'px';src($('paper'),doc.loadPage(idx),Math.min(scale*2.1,5000/Math.max(W,H)))}
$('plus').onclick=()=>zoom(scale*1.2);$('minus').onclick=()=>zoom(scale/1.2);$('zoom').onclick=()=>zoom(1);$('fit').onclick=()=>zoom((area.clientWidth-(mobile()?28:60))/W)
function clear(tool='edit'){
 mode=tool;chosen=-1;document.querySelector('.selected')?.classList.remove('selected')
 $('props').classList.remove('show');$('fields').hidden=true;$('empty').hidden=false;$('heading').textContent='Text properties'
 $('empty').textContent=mode==='edit'?'Click a line of text on the page to edit it.':'Click the page to choose a position.'
 for(let b of $('tools').children)b.classList.toggle('active',b.id===mode)
 $('layer').style.cursor=mode==='edit'?'default':'crosshair'
 if(mode!=='edit')msg('Click the page to choose a position.')
}
function select(n,x,y){
 chosen=n;custom=null;let a=items[n],text=!!a||mode==='add'
 document.querySelector('.selected')?.classList.remove('selected')
 if(a)$('layer').children[n].classList.add('selected')
 $('fields').hidden=false;$('empty').hidden=true;$('props').classList.add('show');$('props').scrollTop=0
 $('heading').textContent=a?'Text properties':text?'Add text':mode==='box'?'Rectangle':'Add image'
 $('remove').hidden=$('fitrow').hidden=!a;$('typography').hidden=!text;$('content').required=text;$('dims').hidden=text;$('tint').hidden=mode==='picture'
 $('content').value=a?.text||'';$('size').value=+(a?.s||16).toFixed(3)
 $('face').options[0].textContent=a?.name.replace(/^[A-Z]{6}\+/,'')||'Helvetica';$('face').value=a?'':'Helvetica'
 $('bold').classList.toggle('active',!!a?.bold);$('italic').classList.toggle('active',!!a?.italic)
 $('color').value=a?.color||(mode==='box'?'#ffffff':'#18232d');$('color').oninput()
 $('left').value=+(a?.x??x).toFixed(3);$('top').value=+(a?.y??y).toFixed(3)
 $('wide').value=Math.min(150,Math.max(1,Math.floor(W-(x||0))));$('high').value=35
 if(mode==='picture'){let im=new m.Image(image);$('high').value=Math.max(1,Math.round(+$('wide').value*im.getHeight()/im.getWidth()))}
 $('shrink').checked=true
}
$('layer').onclick=e=>{if(mode==='edit')return clear();let rect=$('layer').getBoundingClientRect();select(-1,(e.clientX-rect.left)/scale,(e.clientY-rect.top)/scale);if(mode==='add')$('content').focus()}
$('close').onclick=$('edit').onclick=()=>clear();$('add').onclick=()=>clear('add');$('box').onclick=()=>clear('box')
$('color').oninput=()=>$('hex').textContent=$('color').value.toUpperCase()
for(let k of ['bold','italic'])$(k).onclick=()=>{$(k).classList.toggle('active');if(!$('face').value||$('face').value==='custom')$('face').value=items[chosen]?.family||'Helvetica'}
function picker(button,input,fn){$(button).onclick=()=>{$(input).value='';$(input).click()};$(input).onchange=guard(async()=>{let f=$(input).files[0];if(f)fn(new Uint8Array(await f.arrayBuffer()),f.name)})}
picker('upload','file',load);picker('picture','photo',data=>{new m.Image(data);image=data;clear('picture')})
$('face').onchange=()=>{if($('face').value==='custom'){$('fontfile').value='';$('fontfile').click()}}
$('fontfile').onchange=guard(async()=>{let f=$('fontfile').files[0];if(f){custom=new m.Font('LocalFont',new Uint8Array(await f.arrayBuffer()));$('face').options[4].textContent=f.name}})
function commit(del){
 let text=del||['box','picture'].includes(mode)?'':$('content').value
 if(/[\r\n]/.test(text))return msg('Edit one line at a time.')
 if($('face').value==='custom'&&!custom&&!del)return msg('Choose a font file first.')
 let opt={text,s:+$('size').value,x:+$('left').value,y:+$('top').value,color:$('color').value,family:$('face').value,custom:$('face').value==='custom'?custom:null,bold:$('bold').classList.contains('active'),italic:$('italic').classList.contains('active'),fit:$('shrink').checked,image:mode==='picture'?image:null,shape:mode==='box',w:+$('wide').value,h:+$('high').value}
 if(!del&&(opt.x<0||opt.y<0||opt.x>=W||opt.y>=H))return msg('Choose a position inside the page.')
 let result=change(bytes,idx,chosen,opt),next=open(result)
 if(text&&!lines(next.loadPage(idx)).some(l=>l.text.includes(text.trim())))return msg('Could not verify text. Try Helvetica or another font.')
 history.push({bytes,idx});while(history.length>1&&(history.length>15||history.reduce((s,h)=>s+h.bytes.length,0)>100000000))history.shift();future=[];bytes=result;doc=next;render();thumb(idx);msg(del?'Text deleted':'Changes applied')
}
$('props').onsubmit=e=>{e.preventDefault();guard(commit)(false)};$('remove').onclick=guard(()=>commit(true))
function step(from,to){if(!from.length)return;let v=from.pop();to.push({bytes,idx:v.idx});bytes=v.bytes;idx=v.idx;doc=open(bytes);render();thumb(idx)}
$('undo').onclick=()=>step(history,future);$('redo').onclick=()=>step(future,history)
$('save').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));a.download=$('filename').textContent.replace(/\.pdf$/i,'')+'-edited.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
window.ondragover=e=>e.preventDefault();window.ondrop=guard(async e=>{e.preventDefault();let f=e.dataTransfer.files[0];if(f)load(new Uint8Array(await f.arrayBuffer()),f.name)})
window.onkeydown=e=>{if(e.key==='Escape')clear();if((e.ctrlKey||e.metaKey)&&e.key==='z'&&!e.target.matches('textarea,input')){e.preventDefault();$(e.shiftKey?'redo':'undo').click()}}
await guard(async()=>{let data=await (await fetch('./Amalfi.pdf')).arrayBuffer();if(!doc)load(new Uint8Array(data),'Amalfi Coast.pdf',true)})()
