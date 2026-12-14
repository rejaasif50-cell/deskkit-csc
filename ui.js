const $=id=>document.getElementById(id),svg=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>'
const categories={'All tools':'LayoutGrid',Favourites:'Star',Recent:'History',[photo]:'Image',[pdf]:'FileText',[cash]:'Wallet',[dates]:'CalendarDays',[data]:'Table2',[txt]:'Type',[qr]:'QrCode',[printCat]:'Printer',Conversions:'Ruler'}
const colors=['#3658dc','#df9020','#178599','#4f56dc','#e54953','#068764','#dc7217','#078d80','#b44992','#8154d9','#167cc3','#526c9c']
let fav=[],recent=[],cat='All tools',limit=24,current,url,epoch=0
try{fav=JSON.parse(localStorage.deskkit||'[]')}catch{}
const names=Object.keys(categories),q=$('q'),box=$('box'),out=$('result'),form=$('form')
$('logo').innerHTML=svg('Layers');$('lens').innerHTML=svg('Search');$('menu').innerHTML=svg('Menu');$('privacy').innerHTML=svg('ShieldCheck')+'Local processing'
q.placeholder='Search '+tools.length+' tools, e.g. photo, PDF, GST'
$('menu').onclick=$('shade').onclick=()=>document.body.classList.toggle('show')
const featured=[0,2,1,17,3,26,19,18,tools.findIndex(t=>t.name==='Excel row search'),27,4,tools.findIndex(t=>t.name==='GST add')]
const order=[...new Set([...featured,...tools.map(t=>t.id)])].map(i=>tools[i])
const selectCat=c=>c===names[0]?order:c===names[1]?fav.map(i=>tools[i]).filter(Boolean):c===names[2]?recent.map(i=>tools[i]):tools.filter(t=>t.cat===c)
function draw(){
 $('nav').innerHTML=names.map((n,i)=>(i===3?'<h5>CATEGORIES</h5>':'')+'<button data-cat="'+i+'" class="'+(cat===n?'active':'')+'">'+svg(categories[n])+n+'<small>'+selectCat(n).length+'</small></button>').join('')
 let words=q.value.toLowerCase().trim().replace(/\bto\b/g,' ').split(/\s+/)
 let list=selectCat(cat).filter(t=>words.every(w=>(t.name+' '+t.desc+' '+t.cat).toLowerCase().includes(w)))
 $('heading').textContent=q.value?'Search results':cat
 $('count').textContent=list.length+' tools'
 $('grid').innerHTML=list.slice(0,limit).map(t=>'<div class=tile><button class=open data-tool="'+t.id+'"><i style="--c:'+colors[names.indexOf(t.cat)]+'">'+svg(t.icon||categories[t.cat])+'</i><b>'+t.name+'</b><small>'+t.desc+'</small></button><button class="fav '+(fav.includes(t.id)?'yes':'')+'" aria-pressed="'+fav.includes(t.id)+'" aria-label="Favourite '+t.name+'" data-fav="'+t.id+'">'+svg('Star')+'</button></div>').join('')||'<p>'+(q.value?'No match. Try another keyword.':cat==='Recent'?'Open a tool to see it here.':'Use the star on a tool to save it here.')+'</p>'
 $('more').style.display=list.length>limit?'flex':'none'
}
$('nav').onclick=e=>{let b=e.target.closest('button');if(!b)return;cat=names[b.dataset.cat];limit=24;q.value='';document.body.classList.remove('show');draw();scrollTo(0,0)}
q.oninput=()=>{cat=names[0];limit=24;draw()}
$('more').onclick=()=>{limit+=48;draw()}
document.onkeydown=e=>{if(!box.open&&e.key==='/'&&document.activeElement!==q){e.preventDefault();q.focus()}}
$('grid').onclick=e=>{
 let b=e.target.closest('button');if(!b)return
 if(b.dataset.fav!=null){let id=+b.dataset.fav;fav=fav.includes(id)?fav.filter(i=>i!==id):[id,...fav];try{localStorage.deskkit=JSON.stringify(fav)}catch{}draw();return}
 current=tools[+b.dataset.tool];recent=[current.id,...recent.filter(i=>i!==current.id)].slice(0,15);draw()
 $('title').textContent=current.name;$('desc').textContent=current.desc
 form.replaceChildren()
 for(let field of current.fields){
 let [key,value]=field.split('='),kind=key[0],l=document.createElement('label'),i=document.createElement(kind==='#'?'textarea':'input')
 l.textContent=key.replace(/^[@*#~:]/,'')
 if(kind==='@'||kind==='*'){i.type='file';i.accept=key.includes('PDF')?'application/pdf':'image/*';i.multiple=kind==='*'}
 else if(kind==='~'){i.type='date';let now=new Date;i.value=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)}
 else if(!['#',':'].includes(kind)){i.type='number';i.step='any';i.value=value||''}
 else if(key===':Password')i.type='password'
 if(kind==='#'&&current.cat===printCat)i.style.minHeight='58px'
 i.required=true;l.append(i);form.append(l)
 }
 let run=document.createElement('button');run.className='run';run.innerHTML='Run tool '+svg('ArrowRight');form.append(run);box.showModal();box.scrollTop=0
}
function reset(){epoch++;if(url)URL.revokeObjectURL(url);url=null;out.replaceChildren();$('paper').replaceChildren()}
$('closeBtn').onclick=()=>box.close()
box.onclose=()=>{reset();form.replaceChildren()}
form.oninput=reset
function button(name,fn){let b=document.createElement('button');b.textContent=name;b.onclick=fn;out.append(b)}
function download(b,name){url=URL.createObjectURL(b);let a=document.createElement('a');a.href=url;a.download=name;a.textContent='Download '+name;out.append(a)}
form.onsubmit=async e=>{
 e.preventDefault();reset();let job=epoch;out.textContent='Processing…'
 try{
 let args=Array.from(form.querySelectorAll('input,textarea'),i=>i.type==='file'?i.multiple?[...i.files]:i.files[0]:i.type==='number'?i.valueAsNumber:i.type==='date'?i.valueAsDate:i.value)
 let r=await current.run(...args);if(job!==epoch)return;out.replaceChildren()
 let preview
 if(r?.b){let p=document.createElement('p');p.textContent=r.info;out.append(p);download(r.b,r.name)
 if(r.b.type.startsWith('image/')){preview=new Image;preview.src=url;out.prepend(preview)}
 }else{
 let s=String(r);preview=document.createElement('pre');preview.textContent=s;out.append(preview)
 download(new Blob([s],{type:'text/plain'}),current.name==='Excel to CSV'?'rows.csv':'result.txt')
 button('Copy',async e=>{try{await navigator.clipboard.writeText(s);e.target.textContent='Copied'}catch{e.target.textContent='Select text manually'}})
 }
 if(preview)button('Print / PDF',()=>{$('paper').replaceChildren(preview.cloneNode(true));window.print()})
 }catch(err){if(job===epoch)out.textContent=String(err.message||err).slice(0,180)}
 if(job===epoch)out.scrollIntoView({block:'nearest'})
}
draw()
