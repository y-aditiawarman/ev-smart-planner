const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},ld=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}};
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fm=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const fd=m=>{m=Math.round(m);return m>=60?Math.floor(m/60)+' h '+m%60+' min':m+' min'};
const idr=n=>'Rp '+Math.round(n).toLocaleString('en-US'),tm=s=>{const a=s.split(':');return+a[0]*60+ +a[1]};
const R=Math.PI/180,hv=(a,b)=>{const A=(b[0]-a[0])*R,B=(b[1]-a[1])*R,h=Math.sin(A/2)**2+Math.cos(a[0]*R)*Math.cos(b[0]*R)*Math.sin(B/2)**2;return 12742*Math.asin(Math.sqrt(h))};
let CFG={},USER=null,PIN=new Set(),GC={},gm={},map,mapP=null,wps=[null,null],wins=[{l:'Dinner',f:'18:00',t:'19:30',m:30}],vs=[],vi=0,ST={},OV={},EX=new Set(),ov=[];
const DV={n:'Example EV 60 kWh',bat:60,rng:400,avg:15,dc:100,ac:11,tbl:[[60,12],[80,14],[100,17],[120,22]]};
$$('#nav button').forEach(b=>b.onclick=()=>{$$('#nav button').forEach(x=>x.classList.toggle('on',x==b));$$('.tab').forEach(t=>t.classList.toggle('on',t.id=='t-'+b.dataset.t))});

/* ---------- Google Maps loading and place search ---------- */
let PICK=null,ME=null,LOCST='',RESTORE=null;
function loadMaps(){if(mapP)return mapP;
mapP=new Promise((res,rej)=>{window.__gm=res;const s=document.createElement('script');s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(CFG.mapsKey)+'&v=weekly&loading=async&callback=__gm';s.onerror=()=>rej(new Error('Google Maps failed to load'));document.head.appendChild(s)})
.then(async()=>{const m=await google.maps.importLibrary('maps'),k=await google.maps.importLibrary('marker');gm={Map:m.Map,Poly:m.Polyline,AM:k.AdvancedMarkerElement};map=new gm.Map($('#map'),{center:ME||{lat:-2.5,lng:118},zoom:ME?12:5,mapId:'DEMO_MAP_ID',disableDefaultUI:true,zoomControl:true,gestureHandling:'greedy',clickableIcons:true});
map.addListener('click',e=>{if(PICK==null)return;if(e.placeId&&e.stop)e.stop();setFromMap(PICK,e.latLng.lat(),e.latLng.lng(),e.placeId)});drawPts()});
return mapP}
const lbl=i=>i==0?'Start':i==wps.length-1?'Destination':'Stop '+i;
const tok=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2,12);
const bias=()=>ME?{lat:ME.lat,lng:ME.lng}:map&&map.getZoom()>=8?{lat:map.getCenter().lat(),lng:map.getCenter().lng()}:{};
const placeName=p=>p&&p.displayName&&p.displayName.text;
async function getPoint(id,sess){const j=await rj(await fetch('/api/places/point?id='+encodeURIComponent(id)+(sess?'&session='+encodeURIComponent(sess):'')));if(!j.place||!j.place.location)throw new Error('Place has no location');return j.place}
function rRows(){const box=$('#wps');box.innerHTML='';wps.forEach((w,i)=>{const r=document.createElement('div');r.className='row';
r.innerHTML=`<span class="tag">${lbl(i)}</span><div class="acw"><input type="search" enterkeyhint="search" autocomplete="off" aria-label="${lbl(i)}" placeholder="${i==0?'Search start or use your location':'Search a place'}" value="${w?esc(w.n):''}"><ul class="sug" role="listbox" hidden></ul></div>
<div class="rb">${i==0?'<button class="me" aria-label="Use my location" title="Use my location"><i class="bi bi-crosshair"></i></button>':''}<button class="pk${PICK===i?' on':''}" aria-label="Pick on map" title="Pick on map"><i class="bi bi-geo-alt"></i></button><button class="rm" aria-label="Remove" title="Remove" ${wps.length>2?'':'disabled'}><i class="bi bi-x-lg"></i></button></div>${i==0&&LOCST?`<small class="mu">${esc(LOCST)}</small>`:''}`;
r.querySelector('.rm').onclick=()=>{wps.splice(i,1);if(PICK!=null)stopPick();changed()};
r.querySelector('.pk').onclick=()=>startPick(i);
if(i==0)r.querySelector('.me').onclick=()=>locate(true);
ac(r.querySelector('input'),r.querySelector('.sug'),i);box.appendChild(r)})}
function ac(inp,ul,i){let t,sess=null,items=[],sel=-1,seq=0;
const close=()=>{ul.hidden=true;sel=-1};
const show=()=>{ul.innerHTML=items.length?items.map((x,k)=>`<li role="option" data-k="${k}"${k==sel?' class="on" aria-selected="true"':''}><i class="bi bi-geo-alt"></i><span><b>${esc(x.main)}</b><small>${esc(x.sec)}</small></span></li>`).join(''):'<li class="none">No places found</li>';ul.hidden=false};
const choose=async x=>{close();clearTimeout(t);seq++;inp.value=x.main;const s=sess;sess=null;
try{const p=await getPoint(x.id,s);setWp(i,{id:p.id,n:placeName(p)||x.main,lat:p.location.latitude,lng:p.location.longitude})}catch(e){inp.value=wps[i]?wps[i].n:'';$('#st').innerHTML='<span class="er">Could not load that place. Try again.</span>'}};
inp.addEventListener('input',()=>{clearTimeout(t);const q=inp.value.trim();if(q.length<2){items=[];seq++;close();return}
t=setTimeout(async()=>{sess=sess||tok();const n=++seq;try{const j=await jpost('/api/places/autocomplete',{q,session:sess,...bias()});if(n!=seq)return;items=j.list||[];sel=-1;show()}catch(e){if(n==seq){items=[];ul.innerHTML='<li class="none">Search failed: '+esc(e.message)+'</li>';ul.hidden=false}}},250)});
inp.addEventListener('keydown',e=>{if(ul.hidden||!items.length){if(e.key=='Escape')close();return}
if(e.key=='ArrowDown'||e.key=='ArrowUp'){e.preventDefault();sel=(sel+(e.key=='ArrowDown'?1:items.length-1))%items.length;show()}else if(e.key=='Enter'){e.preventDefault();choose(items[Math.max(sel,0)])}else if(e.key=='Escape')close()});
ul.addEventListener('pointerdown',e=>{const li=e.target.closest('li[data-k]');if(li){e.preventDefault();choose(items[+li.dataset.k])}});
inp.addEventListener('focus',()=>inp.select());
inp.addEventListener('blur',()=>setTimeout(()=>{close();if(wps[i]&&document.activeElement!=inp)inp.value=wps[i].n},200))}
function setWp(i,w){wps[i]=w;if(i==0)LOCST='';changed()}
function changed(){RESTORE=null;$('#res').innerHTML='';$('#st').textContent='';ST={};rRows();drawPts()}
function addVia(){wps.splice(wps.length-1,0,null);rRows();const r=$$('#wps .row')[wps.length-2];if(r)r.querySelector('input').focus()}
function startPick(i){if(PICK===i)return stopPick();PICK=i;rRows();$('#pickbar').hidden=false;$('#pickbar span').textContent='Tap the map to set '+lbl(i).toLowerCase()+'.';document.body.classList.add('picking');loadMaps().catch(e=>$('#st').textContent=e.message);$('#map').scrollIntoView({block:'nearest'})}
function stopPick(){PICK=null;$('#pickbar').hidden=true;document.body.classList.remove('picking');rRows()}
async function setFromMap(i,lat,lng,pid){PICK=null;$('#pickbar').hidden=true;document.body.classList.remove('picking');const w={id:null,n:'Pinned point '+lat.toFixed(5)+', '+lng.toFixed(5),lat,lng};setWp(i,w);
try{let p,near=false;if(pid){p=await getPoint(pid)}else{p=(await(await fetch(`/api/places/at?lat=${lat}&lng=${lng}`)).json()).place;near=true}
if(p&&placeName(p)&&wps[i]===w){w.id=p.id;w.n=(near?'Near ':'')+placeName(p);if(!near&&p.location){w.lat=p.location.latitude;w.lng=p.location.longitude}changed()}}catch(e){}}
function locate(manual){if(!navigator.geolocation){LOCST='Location is not available here. Search the start or pick it on the map.';rRows();return}
if(manual||!wps[0]){LOCST='Finding your location…';rRows()}
navigator.geolocation.getCurrentPosition(p=>{ME={lat:p.coords.latitude,lng:p.coords.longitude};LOCST='';if(manual||!wps[0])setWp(0,{id:null,n:'My location',lat:ME.lat,lng:ME.lng,me:1});else rRows()},
e=>{LOCST=(e.code==1?'Location permission is off.':'Could not get your location.')+' Search the start or pick it on the map.';if(manual||!wps[0])rRows()},{enableHighAccuracy:true,timeout:12000,maximumAge:120000})}
function mk(p,txt,bg,drag){const d=document.createElement('div');d.textContent=txt;d.style.cssText='background:'+bg+';color:#fff;border-radius:50%;min-width:22px;height:22px;display:grid;place-items:center;font:700 12px system-ui;border:2px solid #fff;box-shadow:0 1px 3px #0006';const m=new gm.AM({map,position:p,content:d,gmpDraggable:!!drag});ov.push(m);return m}
const clearOv=()=>{ov.forEach(o=>o.setMap?o.setMap(null):o.map=null);ov=[]};
function drawPts(){if(!map)return;clearOv();const pts=[];wps.forEach((w,i)=>{if(!w)return;pts.push(w);const m=mk({lat:w.lat,lng:w.lng},i==0?'A':i==wps.length-1?'B':String(i),i==0?'#0a7d62':'#13201b',1);m.addListener('dragend',e=>{const q=e.latLng||m.position;setFromMap(i,typeof q.lat=='function'?q.lat():q.lat,typeof q.lng=='function'?q.lng():q.lng)})});
if(pts.length==1){map.setCenter(pts[0]);if(map.getZoom()<12)map.setZoom(13)}else if(pts.length>1){const la=pts.map(p=>p.lat),lo=pts.map(p=>p.lng);map.fitBounds({north:Math.max(...la),south:Math.min(...la),east:Math.max(...lo),west:Math.min(...lo)},40)}}

/* ---------- vehicles, windows, keys ---------- */
function rV(){$('#vsel').innerHTML=vs.map((v,i)=>`<option value="${i}"${i==vi?' selected':''}>${esc(v.n)}</option>`).join('');const v=vs[vi];$('#vn').value=v.n;$('#vb').value=v.bat;$('#vr').value=v.rng;$('#va').value=v.avg;$('#vd').value=v.dc;$('#vac').value=v.ac;$('#vt').value=v.tbl.map(r=>r.join('=')).join('\n')}
const selV=()=>{vi=+$('#vsel').value;rV()};
function saveV(){const t=$('#vt').value.split('\n').map(l=>l.split('=').map(Number)).filter(r=>r.length==2&&r[0]>0&&r[1]>0).sort((a,b)=>a[0]-b[0]),bat=+$('#vb').value,rng=+$('#vr').value;vs[vi]={n:$('#vn').value||'Vehicle',bat,rng,avg:+$('#va').value||+(bat/rng*100).toFixed(1),dc:+$('#vd').value||50,ac:+$('#vac').value||7,tbl:t};usv('evveh',vs);rV()}
const newV=()=>{vs.push({...DV,n:'New vehicle'});vi=vs.length-1;usv('evveh',vs);rV()},delV=()=>{if(vs.length>1){vs.splice(vi,1);vi=0;usv('evveh',vs);rV()}};
function rW(){$('#wins').innerHTML=wins.map((w,i)=>`<div class="w"><input value="${esc(w.l)}" oninput="wins[${i}].l=this.value"><input type="time" value="${w.f}" oninput="wins[${i}].f=this.value"><input type="time" value="${w.t}" oninput="wins[${i}].t=this.value"><input type="number" value="${w.m}" title="minutes" oninput="wins[${i}].m=+this.value"><button aria-label="Remove" onclick="wins.splice(${i},1);rW()">×</button></div>`).join('')}
const addW=()=>{wins.push({l:'Prayer',f:'12:00',t:'13:00',m:20});rW()};
const getF=()=>{const o={};$$('[data-k]').forEach(e=>o[e.dataset.k]=e.type=='checkbox'?e.checked:e.value);return o};
const setF=o=>$$('[data-k]').forEach(e=>{if(o[e.dataset.k]!=null){if(e.type=='checkbox')e.checked=o[e.dataset.k];else e.value=o[e.dataset.k]}});

/* ---------- routing and traffic ---------- */
async function getRoute(o){const pt=w=>({location:{latLng:{latitude:w.lat,longitude:w.lng}}});let d=new Date(o.dep||Date.now());const dm=d.getHours()*60+d.getMinutes();if(d<Date.now()+60000)d=new Date(Date.now()+120000);
const r=await fetch('/api/routes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({origin:pt(wps[0]),destination:pt(wps[wps.length-1]),intermediates:wps.slice(1,-1).map(pt),travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE_OPTIMAL',departureTime:d.toISOString(),extraComputations:['TRAFFIC_ON_POLYLINE','TOLLS'],languageCode:'en-US'})});
const j=await rj(r);if(!j.routes||!j.routes[0])throw new Error(j.error?j.error.message:'No route found');j.routes[0].dm=dm;return j.routes[0]}
function decode(s){let i=0,la=0,lo=0,o=[];while(i<s.length){for(const k of[0,1]){let b,sh=0,r=0;do{b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5}while(b>=32);const v=r&1?~(r>>1):r>>1;k?lo+=v:la+=v}o.push([la/1e5,lo/1e5])}return o}
const sec=s=>parseFloat(s)||0;
function consAt(v,s,o){if(o.avg||!v.tbl.length)return v.avg;const t=v.tbl;if(s<=t[0][0])return t[0][1];if(s>=t[t.length-1][0])return t[t.length-1][1];for(let i=1;i<t.length;i++)if(s<=t[i][0]){const a=t[i-1],b=t[i];return a[1]+(b[1]-a[1])*(s-a[0])/(b[0]-a[0])}}
function buildModel(rt,o,v){const pts=decode(rt.polyline.encodedPolyline),cd=[0];for(let i=1;i<pts.length;i++)cd.push(cd[i-1]+hv(pts[i-1],pts[i]));const D=rt.distanceMeters/1000,k=D/(cd[cd.length-1]||1);for(let i=0;i<cd.length;i++)cd[i]*=k;
let a=0;const base=[];rt.legs.forEach(l=>(l.steps||[]).forEach(s=>{const d=(s.distanceMeters||0)/1000,t=sec(s.staticDuration)/3600;if(d>0)base.push([a,a+d,t>0?Math.min(d/t,130):60]);a+=d}));const sc=a?D/a:1;base.forEach(b=>{b[0]*=sc;b[1]*=sc});
const tr=((rt.travelAdvisory||{}).speedReadingIntervals||[]).map(s=>[cd[s.startPolylinePointIndex||0],cd[Math.min(s.endPolylinePointIndex,cd.length-1)],s.speed=='TRAFFIC_JAM'?.3:s.speed=='SLOW'?.6:1,s.speed]);
const br=new Set([0,D]);base.forEach(b=>{br.add(b[0]);br.add(b[1])});tr.forEach(t=>{br.add(t[0]);br.add(t[1])});const bk=[...br].filter(x=>x>=0&&x<=D).sort((x,y)=>x-y);
const E=[0],T=[0];for(let i=0;i<bk.length-1;i++){const m=(bk[i]+bk[i+1])/2,b=base.find(b=>m>=b[0]&&m<b[1]),t=tr.find(t=>m>=t[0]&&m<t[1]),s=Math.max(15,Math.min((b?b[2]:80)*(t?t[2]:1),o.maxs||110)),L=bk[i+1]-bk[i];E.push(E[i]+L*consAt(v,s,o)/100);T.push(T[i]+L/s)}
let lc=0;const legCh=rt.legs.map(l=>lc+=l.distanceMeters/1000);
return{pts,cd,D,bk,E,T,tr,legCh,gdur:sec(rt.duration)/60}}
const at=(M,arr,x)=>{const bk=M.bk;x=Math.max(0,Math.min(M.D,x));let lo=0,hi=bk.length-2;while(lo<hi){const m=(lo+hi+1)>>1;if(bk[m]<=x)lo=m;else hi=m-1}return arr[lo]+(x-bk[lo])/((bk[lo+1]-bk[lo])||1)*(arr[lo+1]-arr[lo])};
function pointAt(M,x){let i=M.cd.findIndex(c=>c>=x);return M.pts[i<0?M.pts.length-1:i]}

/* ---------- chargers (Open Charge Map) ---------- */
const CT={33:'CCS2',2:'CHAdeMO',25:'Type2',1036:'Type2'};
async function fetchChargers(M){const sm=[];for(let x=0;x<M.D+1;x+=35)sm.push(pointAt(M,Math.min(x,M.D)));const seen=new Map();let n=0;
let bad=0,lastErr=null;const one=async p=>{let j;try{j=await rj(await fetch(`/api/ocm?latitude=${p[0]}&longitude=${p[1]}`))}catch(e){bad++;lastErr=e;return}if(!Array.isArray(j))return;$('#st').textContent='Loading chargers '+(++n)+'/'+sm.length;(j||[]).forEach(c=>{if(seen.has(c.ID)||(c.StatusType&&c.StatusType.IsOperational===false))return;const a=c.AddressInfo,cn=(c.Connections||[]).map(x=>({t:CT[x.ConnectionTypeID],kw:x.PowerKW||0,q:x.Quantity||1})).filter(x=>x.t&&x.kw>0);if(!cn.length)return;seen.set(c.ID,{id:c.ID,n:a.Title,op:c.OperatorInfo&&c.OperatorInfo.Title,lat:a.Latitude,lng:a.Longitude,cn})})};
for(let i=0;i<sm.length;i+=3)await Promise.all(sm.slice(i,i+3).map(one));
if(bad==sm.length)throw new Error('Could not load chargers. '+lastErr.message);
const out=[];seen.forEach(c=>{const k=Math.cos(c.lat*R)*111.32;let b=1e9,bi=0;for(let i=0;i<M.pts.length;i+=1){const d=Math.hypot((M.pts[i][1]-c.lng)*k,(M.pts[i][0]-c.lat)*110.57);if(d<b){b=d;bi=i}}if(b<=6){c.ch=M.cd[bi];c.off=b;out.push(c)}});return out}

/* ---------- planner ---------- */
const ctime=(s,t,kw,bat)=>{let m=0;const a=Math.min(t,80)-s;if(a>0)m+=a/100*bat/(kw*.95)*60;const b=t-Math.max(s,80);if(b>0)m+=b/100*bat/(kw*.4)*60;return m};
function runPlan(o,v){const M=ST.M,bat=v.bat,s0=+o.s0,E=x=>at(M,M.E,x),T=x=>at(M,M.T,x),types=['CCS2','CHAdeMO','Type2'].filter(t=>o[t]),mkw=+o.mkw||0;
const cs=[];ST.C.forEach(c=>{if(EX.has(c.id))return;const k=c.cn.filter(x=>types.includes(x.t)&&x.kw>=mkw);if(!k.length)return;const b=k.reduce((a,x)=>x.kw>a.kw?x:a,k[0]);cs.push({...c,kw:Math.min(b.kw,b.t=='Type2'?v.ac:v.dc),t:b.t,k:k.reduce((s,x)=>s+x.q,0)})});
cs.sort((a,b)=>a.ch-b.ch);const nodes=[{ch:0},...cs,{ch:M.D,dest:1}],N=nodes.length,amin=+o.amin,dmin=+o.dmin,cap=o.mode=='m'?+o.capm:+o.cap;
const rs=n=>n.dest?dmin:(OV[n.id]&&OV[n.id].a!=null?OV[n.id].a:amin);
const W=wins.filter(w=>w.f&&w.t).map(w=>{let f=tm(w.f),t=tm(w.t);if(t<M.dm){f+=1440;t+=1440}return{l:w.l,f,t,m:w.m||0}}),PN=[...PIN].slice(0,6),MM=1<<(W.length+PN.length);
const best=Array.from({length:N},()=>new Array(MM).fill(null)),better=(a,b)=>!b||(o.mode=='m'?(a.stops<b.stops||(a.stops==b.stops&&a.a<b.a)):a.a<b.a);
best[0][0]={j:0,a:M.dm,soc:s0,mask:0,stops:0,prev:null};
for(let j=0;j<N-1;j++)for(let m=0;m<MM;m++){const L=best[j][m];if(!L)continue;let m2=m,dw=0,nw=[];
if(j>0)W.forEach((w,i)=>{if(!(m2>>i&1)&&L.a>=w.f-30&&L.a<=w.t){m2|=1<<i;dw=Math.max(dw,Math.max(0,w.f-L.a)+w.m);nw.push(w.l)}});const pi=j>0?PN.indexOf(nodes[j].id):-1;if(pi>=0)m2|=1<<(W.length+pi);
const n=nodes[j],o2=OV[n.id]||{},capj=j==0?s0:(o2.to!=null?Math.min(100,o2.to):cap);
for(let k=j+1;k<N;k++){const dE=(E(nodes[k].ch)-E(n.ch))/bat*100;if(dE>capj)break;const tg=j==0?s0:(o2.to!=null?o2.to:rs(nodes[k])+dE);if(tg>capj+1e-9||tg-dE<rs(nodes[k])-1e-9)continue;
let ct=0,dwell=0;if(j>0){const need=tg-L.soc;ct=need>.5?ctime(L.soc,tg,n.kw,bat):0;if(ct==0&&dw==0&&pi<0)continue;dwell=Math.max(ct,dw)+3}
const nl={j:k,a:L.a+dwell+(T(nodes[k].ch)-T(n.ch))*60,soc:Math.max(tg,j?L.soc:tg)-dE,mask:m2,stops:L.stops+(j>0?1:0),prev:L,ct,dwell,tgt:j?Math.max(tg,L.soc):s0,nw};
if(better(nl,best[k][m2]))best[k][m2]=nl}}
let F=null,pc=-1;for(let m=0;m<MM;m++){const L=best[N-1][m];if(!L)continue;const pp=x=>x.toString(2).split('1').length-1,c=pp(m>>W.length)*100+pp(m&((1<<W.length)-1));if(c>pc||(c==pc&&better(L,F))){F=L;pc=c}}
if(!F)return{err:'No feasible plan. Lower the minimum battery, raise the charge limit, relax connector filters, or check charger coverage on this route.'};
const ch=[];for(let L=F;L;L=L.prev)ch.unshift(L);const stops=[];
for(let i=1;i<ch.length-1;i++){const L=ch[i],nx=ch[i+1],c=nodes[L.j],pl=i==1?{ch:0,soc:s0}:{ch:nodes[ch[i-1].j].ch,soc:stops[i-2].tgt};
const lim=(pl.soc-amin)/100*bat,alts=cs.filter(x=>x.id!=c.id&&x.ch>pl.ch+1&&E(x.ch)-E(pl.ch)<=lim).sort((a,b)=>Math.abs(a.ch-c.ch)-Math.abs(b.ch-c.ch)).slice(0,2).map(x=>({c:x,soc:pl.soc-(E(x.ch)-E(pl.ch))/bat*100}));
stops.push({c,arr:L.a,as:L.soc,tgt:nx.tgt,ct:nx.ct,dwell:nx.dwell,wl:nx.nw,kwh:Math.max(0,(nx.tgt-L.soc)/100*bat),alts})}
const un=W.filter((w,i)=>!(F.mask>>i&1)&&w.f<F.a).length;return{stops,fin:F.a,fs:F.soc,drive:T(M.D)*60,ok:un==0,wn:un,pm:PN.filter((id,i)=>!(F.mask>>(W.length+i)&1)).length,s0,energy:E(M.D)}}

/* ---------- main flow ---------- */
async function plan(){const o=getF();$('#res').innerHTML='';try{
if(wps.some(w=>!w))throw new Error('Choose a start, destination and every stop: search a place or pick it on the map.');
const v=vs[vi];$('#st').textContent='Getting route and traffic…';await loadMaps();
const rt=await getRoute(o);ST={rt,M:buildModel(rt,o,v)};ST.M.dm=rt.dm;$('#st').textContent='Loading chargers…';ST.C=await fetchChargers(ST.M);$('#st').textContent='';OV={};EX=new Set();PIN=new Set();
const R0=RESTORE;RESTORE=null;if(R0){const ids=new Set(ST.C.map(c=>c.id));(R0.ex||[]).forEach(id=>ids.has(id)&&EX.add(id));(R0.pin||[]).forEach(id=>ids.has(id)&&!EX.has(id)&&PIN.add(id));Object.entries(R0.ov||{}).forEach(([id,x])=>{if(ids.has(+id))OV[id]=x})}replan();goTop()}catch(e){$('#st').innerHTML='<span class="er">'+esc(e.message)+'</span>'}}
function goTop(){const P=$('#panel'),g=$('#go');P.scrollTo({top:g.getBoundingClientRect().top-P.getBoundingClientRect().top+P.scrollTop-12,behavior:'smooth'})}
function replan(){const o=getF(),v=vs[vi];ST.P=runPlan(o,v);render(o,v)}
function toll(rt,D,o){const t=(rt.travelAdvisory||{}).tollInfo;if(t&&t.estimatedPrice){const x=t.estimatedPrice.find(p=>p.currencyCode=='IDR');if(x)return{v:+(x.units||0)+(x.nanos||0)/1e9,g:1}}return{v:D*(+o.toll||0),g:0}}
function render(o,v){const P=ST.P,M=ST.M;
if(P.err){$('#res').innerHTML='<div class="wn"><i class="bi bi-exclamation-triangle-fill"></i> '+P.err+'</div>';return}
const tl=toll(ST.rt,M.D,o),cc=P.stops.reduce((s,x)=>s+x.kwh*(+o.price),0),dwell=P.stops.reduce((s,x)=>s+x.dwell,0);ST.tl=tl;
const I=(i,t)=>`<i class="bi bi-${i}"></i>${t}`,wn=t=>`<div class="wn">${I('exclamation-triangle-fill',t)}</div>`;
let h='';if(!P.ok)h+=wn(P.wn+' time window(s) could not be met with the available chargers.');if(P.pm)h+=wn(P.pm+' charger(s) you chose could not be included. Check range and connector filters.');
h+=`<div class="sum"><div><b>${fm(P.fin)}</b><span>${I('flag-fill','Arrival')}</span></div><div><b>${fd(P.fin-M.dm)}</b><span>${I('clock-history','Total time')}</span></div><div><b>${P.stops.length}</b><span>${I('ev-station-fill','Stops ('+fd(dwell)+')')}</span></div><div><b>${P.fs.toFixed(0)}%</b><span>${I('battery-half','At arrival')}</span></div><div><b>${Math.round(M.D)} km</b><span>${I('signpost-split','Distance')}</span></div><div><b>${idr(cc+tl.v)}</b><span>${I('cash-coin','Toll '+idr(tl.v)+(tl.g?'':' est.')+' + charging '+idr(cc))}</span></div></div>`;
h+=`<p class="mu">Driving ${fd(P.drive)} in the model. Google traffic estimate without stops: ${fd(M.gdur)}. Energy ${P.energy.toFixed(0)} kWh.</p>`+chart(P,M,+o.amin);
h+=`<div class="bar"><button class="p" onclick="openGM()">${I('box-arrow-up-right','Open in Google Maps')}</button><button class="user-only" onclick="busy(this,async()=>{await wait(500);saveTrip()})" data-busy="Saving…">${I('bookmark-plus-fill','Save trip')}</button></div>`;
const T=ch=>M.dm+at(M,M.T,ch)*60+P.stops.filter(s=>s.c.ch<ch).reduce((a,s)=>a+s.dwell,0),end=wps.length-1;
const pt=(w,ic,t,sub)=>`<div class="stop pt" data-w="${w}" tabindex="0" role="button"><h3>${I(ic,t)}</h3><p class="mu">${sub}</p></div>`;
const sc=(s,i)=>{const c=s.c,x=OV[c.id]||{};return{ch:c.ch,h:`<div class="stop" data-s="${i}" tabindex="0" role="button"><h3>${I('ev-station-fill',(i+1)+'. '+fm(s.arr)+' '+esc(c.n))}${PIN.has(c.id)?' <i class="bi bi-pin-angle-fill" title="Your choice"></i>':''}</h3><p class="mu">${esc(c.op||'')} · km ${Math.round(c.ch)} · ${c.kw} kW ${c.t} · ${c.k} connectors</p>
<p>${I('battery-half','Arrive <b>'+s.as.toFixed(0)+'%</b> → charge to <b>'+s.tgt.toFixed(0)+'%</b>')} · ${fd(s.dwell)}${s.wl.length?' ('+esc(s.wl.join(', '))+')':''} · ${s.kwh.toFixed(0)} kWh · ${idr(s.kwh*(+o.price))}</p>
${s.alts.length?'<p class="mu">'+I('arrow-left-right','If skipped, switch to:')+'</p><div class="alts">'+s.alts.map(a=>`<button class="alt" onclick="swap(${c.id},${a.c.id})">${I('ev-station',esc(a.c.n))}<small>km ${Math.round(a.c.ch)} · ${a.c.kw} kW · ${a.soc.toFixed(0)}%</small></button>`).join('')+'</div>':''}
<div class="g"><div><label>Min arrival (%)</label><input type="number" placeholder="${o.amin}" value="${x.a!=null?x.a:''}" onchange="setOv(${c.id},'a',this.value)"></div><div><label>Charge to (%)</label><input type="number" placeholder="${s.tgt.toFixed(0)} auto" value="${x.to!=null?x.to:''}" onchange="setOv(${c.id},'to',this.value)"></div></div>
<div class="bar"><button onclick="busy(this,()=>avail(${i}))" data-busy="Checking…">${I('activity','Live availability')}</button><button onclick="skip(${c.id})">${I('skip-forward-fill','Skip')}</button></div><p class="mu" id="av${i}">Tap the card for details and photos.</p></div>`}};
const mid=[...wps.slice(1,-1).map((w,i)=>({ch:M.legCh[i],h:pt(i+1,'signpost-split',fm(T(M.legCh[i]))+' Stop: '+esc(w.n),'Tap for details and photos')})),...P.stops.map(sc)].sort((a,b)=>a.ch-b.ch);
h+=pt(0,'geo-alt-fill',fm(M.dm)+' Depart '+esc(wps[0].n),'Battery '+P.s0+'%')+mid.map(x=>x.h).join('')+pt(end,'flag-fill',fm(P.fin)+' Arrive '+esc(wps[end].n),'Battery '+P.fs.toFixed(0)+'%');
if(EX.size)h+=`<button onclick="EX.clear();replan()">${I('arrow-counterclockwise','Restore '+EX.size+' skipped charger(s)')}</button>`;
$('#res').innerHTML=h;drawMap()}
function setOv(id,k,v){(OV[id]=OV[id]||{})[k]=v===''?undefined:+v;replan()}
function skip(id){EX.add(id);PIN.delete(id);delete OV[id];replan()}
function swap(o,a){EX.add(o);PIN.delete(o);delete OV[o];EX.delete(a);PIN.add(a);replan()}
function chart(P,M,amin){const W=360,H=170,L=34,R=12,T=22,B=26,x=c=>L+c/M.D*(W-L-R),y=s=>H-B-s/100*(H-T-B),p=[[0,P.s0]];P.stops.forEach(s=>{p.push([s.c.ch,s.as]);p.push([s.c.ch,s.tgt])});p.push([M.D,P.fs]);
const st=[1,2,5].flatMap(m=>[1,10,100,1000].map(e=>m*e)).find(s=>M.D/s<=6)||1000,xt=[];for(let k=0;k<=M.D+1e-9;k+=st)xt.push(k);if(M.D-xt[xt.length-1]>st*.4)xt.push(M.D);
const tx=(a,b,t,an)=>`<text x="${a.toFixed(1)}" y="${b.toFixed(1)}" font-size="9" fill="var(--mu)" text-anchor="${an}">${t}</text>`;
const yg=[0,25,50,75,100].map(s=>`<line x1="${L}" x2="${W-R}" y1="${y(s)}" y2="${y(s)}" stroke="var(--bd)"/>`+tx(L-4,y(s)+3,s+'%','end')).join('');
const xg=xt.map(k=>`<line x1="${x(k).toFixed(1)}" x2="${x(k).toFixed(1)}" y1="${H-B}" y2="${H-B+4}" stroke="var(--mu)"/>`+tx(x(k),H-B+14,Math.round(k),k==0?'start':k==M.D?'end':'middle')).join('');
return`<svg class="ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Battery level along the route">${yg}<line x1="${L}" x2="${L}" y1="${T}" y2="${H-B}" stroke="var(--mu)"/><line x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}" stroke="var(--mu)"/>${xg}${tx(W-R,H-2,'km','end')}<line x1="${L}" x2="${W-R}" y1="${y(amin)}" y2="${y(amin)}" stroke="var(--wr)" stroke-dasharray="4 3"/><polyline fill="none" stroke="var(--ac)" stroke-width="2.5" stroke-linejoin="round" points="${p.map(q=>x(q[0]).toFixed(1)+','+y(q[1]).toFixed(1)).join(' ')}"/><text x="${L}" y="13" font-size="10" fill="var(--mu)">Battery % by distance (km)</text></svg>`}
const wait=ms=>new Promise(r=>setTimeout(r,ms)),guest=()=>!USER||USER.provider=='guest';
async function busy(b,fn){if(b.disabled)return;const old=b.innerHTML;b.disabled=true;b.innerHTML='<i class="bi bi-arrow-repeat spin"></i> '+(b.dataset.busy||'Working…');try{await fn()}finally{b.disabled=false;b.innerHTML=old}}
async function rj(r){const t=await r.text();let j;try{j=JSON.parse(t)}catch(e){throw new Error('Server returned HTTP '+r.status+' instead of data. Try again in a minute.')}if(!r.ok)throw new Error((j&&j.error&&(j.error.message||j.error))||'HTTP '+r.status);return j}
async function jpost(u,b){return rj(await fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}))}
async function nearby(c){const k=c.lat+','+c.lng;if(GC[k]===undefined)GC[k]=(await jpost('/api/places/nearby',{lat:c.lat,lng:c.lng})).place||null;return GC[k]}
const evSum=p=>{let a=0,n=0,x=0;((p&&p.evChargeOptions&&p.evChargeOptions.connectorAggregation)||[]).forEach(c=>{n+=c.count||0;a+=c.availableCount||0;x+=c.outOfServiceCount||0});return n?{a,n,x}:null};
async function avail(i){const s=ST.P.stops[i],el=$('#av'+i);try{delete GC[s.c.lat+','+s.c.lng];const p=await nearby(s.c),e=evSum(p);el.innerHTML=e?`<i class="bi bi-check-circle-fill ok"></i> ${esc(p.displayName.text)}: ${e.a} of ${e.n} connectors available`+(e.x?`, ${e.x} out of service`:''):'No live availability data for this site.'}catch(err){el.textContent='Availability check failed.'}}
const openStop=i=>{const s=ST.P.stops[i];showDetail({title:s.c.n,lat:s.c.lat,lng:s.c.lng,s})},openWp=i=>showDetail({title:wps[i].n,lat:wps[i].lat,lng:wps[i].lng,pid:wps[i].id,wp:1});
async function showDetail(t){const d=$('#dlg'),b=d.querySelector('.dc');b.innerHTML=`<h3>${esc(t.title)}</h3><p class="mu"><i class="bi bi-arrow-repeat spin"></i> Loading from Google Maps…</p>`;if(!d.open)d.showModal();
let p=null;try{p=t.pid?(await (await fetch('/api/places/details?id='+encodeURIComponent(t.pid))).json()).place:t.wp?null:await nearby(t)}catch(e){}
const I=(i,x)=>`<i class="bi bi-${i}"></i>${x}`,ph=(p&&p.photos||[]).slice(0,8);let h=`<h3>${esc(t.title)}</h3>`;
h+=ph.length?'<div class="ph">'+ph.map(x=>`<figure><img loading="lazy" alt="" src="/api/places/photo?w=640&name=${encodeURIComponent(x.name)}"><figcaption>${esc((x.authorAttributions&&x.authorAttributions[0]||{}).displayName||'')}</figcaption></figure>`).join('')+'</div>':`<p class="mu">${I('image','No photos available from Google Maps.')}</p>`;
if(p){if(p.rating)h+=`<p>${I('star-fill',p.rating.toFixed(1))} <span class="mu">(${p.userRatingCount||0} reviews)</span></p>`;if(p.formattedAddress)h+=`<p>${I('geo-alt',esc(p.formattedAddress))}</p>`;
const oh=p.regularOpeningHours;if(oh)h+=`<p>${I('clock',oh.openNow==null?'Opening hours':oh.openNow?'Open now':'Closed now')}</p>`+(oh.weekdayDescriptions?`<details><summary>Weekly hours</summary>${oh.weekdayDescriptions.map(esc).join('<br>')}</details>`:'');
if(p.nationalPhoneNumber)h+=`<p>${I('telephone',esc(p.nationalPhoneNumber))}</p>`;if(p.websiteUri)h+=`<p>${I('globe2','<a href="'+esc(p.websiteUri)+'" target="_blank" rel="noopener">Website</a>')}</p>`;
const e=evSum(p);if(e)h+=`<p>${I('plug-fill',e.a+' of '+e.n+' connectors available'+(e.x?', '+e.x+' out of service':''))}</p>`}
else h+=`<p class="mu">${I('info-circle','Google Maps has no extra details for this point.')}</p>`;
if(t.s){const c=t.s.c;h+=`<p>${I('ev-station-fill',esc(c.op||'Charger')+' · '+c.kw+' kW '+c.t+' · '+c.k+' connectors')}</p><p>${I('battery-half','Arrive '+t.s.as.toFixed(0)+'% → charge to '+t.s.tgt.toFixed(0)+'% · '+fd(t.s.dwell)+' · '+t.s.kwh.toFixed(0)+' kWh · '+idr(t.s.kwh*(+getF().price)))}</p>`}
h+=`<div class="bar"><a class="bt p" target="_blank" rel="noopener" href="${esc((p&&p.googleMapsUri)||'https://www.google.com/maps/search/?api=1&query='+t.lat+','+t.lng)}">${I('box-arrow-up-right','Open in Google Maps')}</a></div>`;b.innerHTML=h}
function drawMap(){if(!map)return;clearOv();const M=ST.M,path=M.pts.map(p=>({lat:p[0],lng:p[1]}));
ov.push(new gm.Poly({map,path,strokeColor:'#1a73e8',strokeWeight:5,strokeOpacity:.85}));
M.tr.forEach(t=>{if(t[2]<1){const a=M.cd.findIndex(c=>c>=t[0]),b=M.cd.findIndex(c=>c>=t[1]);ov.push(new gm.Poly({map,path:path.slice(a,b<0?undefined:b+1),strokeColor:t[2]<.5?'#c5221f':'#f29900',strokeWeight:6}))}});
const dot=(p,txt,bg,fn)=>{const m=mk(p,txt,bg);m.gmpClickable=true;m.title='Tap for details';m.content.style.cursor='pointer';m.addEventListener('gmp-click',fn)};
wps.forEach((w,i)=>dot({lat:w.lat,lng:w.lng},i==0?'A':i==wps.length-1?'B':'•','#13201b',()=>openWp(i)));ST.P.stops.forEach((s,i)=>dot({lat:s.c.lat,lng:s.c.lng},i+1,'#0a7d62',()=>openStop(i)));
const la=path.map(p=>p.lat),lo=path.map(p=>p.lng);map.fitBounds({north:Math.max(...la),south:Math.min(...la),east:Math.max(...lo),west:Math.min(...lo)},30)}
function openGM(){const f=w=>w.lat+','+w.lng,M=ST.M,via=wps.slice(1,-1).map((w,i)=>({ch:M.legCh[i],p:f(w)})).concat(ST.P.stops.map(s=>({ch:s.c.ch,p:s.c.lat+','+s.c.lng}))).sort((a,b)=>a.ch-b.ch).map(x=>x.p);
const u='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+f(wps[0])+'&destination='+f(wps[wps.length-1])+(via.length?'&waypoints='+encodeURIComponent(via.slice(0,9).join('|')):'');if(via.length>9)alert('Google Maps links accept 9 waypoints; the last '+(via.length-9)+' were left out.');window.open(u,'_blank')}

/* ---------- saved trips: every route point, the charging stops, and the choices made on them ---------- */
function saveTrip(){if(guest())return;if(wps.some(w=>!w)){alert('Choose all route points first.');return}const n=$('#tn').value.trim()||wps[0].n+' → '+wps[wps.length-1].n,P=ST.P&&!ST.P.err?ST.P:null;
const chg=P?P.stops.map(s=>({id:s.c.id,n:s.c.n,op:s.c.op||'',lat:s.c.lat,lng:s.c.lng,km:Math.round(s.c.ch),arr:fm(s.arr),as:Math.round(s.as),tgt:Math.round(s.tgt)})):[];
const t=uld('evtrips',[]);t.unshift({id:Date.now(),n,wps:wps.map(w=>({...w})),wins:wins.map(w=>({...w})),form:getF(),veh:vs[vi].n,ov:OV,ex:[...EX],pin:[...PIN],chg,plan:P?{arr:fm(P.fin),stops:P.stops.length}:null});usv('evtrips',t.slice(0,100));$('#tn').value='';rT();
$('#st').textContent='Saved "'+n+'" with '+wps.length+' route points'+(chg.length?' and '+chg.length+' charging stop(s)':'')+'.'}
function rT(){if(guest()){$('#trips').innerHTML='<div class="wn"><i class="bi bi-lock-fill"></i> Sign in with Google or Facebook to save trips and vehicle profiles.</div>';return}const t=uld('evtrips',[]);
$('#trips').innerHTML=t.length?t.map(x=>`<div class="k"><span><b>${esc(x.n)}</b><small class="mu chain"><i class="bi bi-signpost-split"></i>${x.wps.map(w=>esc(w.n)).join(' → ')}</small>${(x.chg||[]).length?`<small class="mu chain"><i class="bi bi-ev-station-fill"></i>${x.chg.map(c=>esc(c.arr+' '+c.n)).join(' · ')}</small>`:''}${x.plan?`<small class="mu chain">${x.plan.stops} charging stop(s), arrive ${x.plan.arr}</small>`:''}</span><button onclick="busy(this,()=>loadTrip(${x.id}))" data-busy="Loading…">Load</button><button aria-label="Delete" onclick="delTrip(${x.id})">×</button></div>`).join(''):'<p class="mu">No saved trips yet. Plan a trip, then save it here.</p>'}
async function loadTrip(id){const x=uld('evtrips',[]).find(t=>t.id==id);if(!x)return;if(PICK!=null)stopPick();wps=x.wps.map(w=>({...w}));wins=(x.wins||[]).map(w=>({...w}));const dep=$('#dep').value;setF(x.form||{});$('#dep').value=dep;
const i=vs.findIndex(v=>v.n==x.veh);if(i>=0)vi=i;rV();rW();changed();RESTORE={ex:x.ex||[],pin:[...new Set([...(x.pin||[]),...(x.chg||[]).map(c=>c.id)])],ov:x.ov||{}};
document.querySelector('[data-t=route]').click();await plan();if(!$('#st').querySelector('.er'))$('#st').textContent='Loaded "'+x.n+'" with its '+wps.length+' route points'+((x.chg||[]).length?' and saved charging stops':'')+', recalculated for the departure time above.'}
function delTrip(id){usv('evtrips',uld('evtrips',[]).filter(t=>t.id!=id));rT()}

/* ---------- init ---------- */
// Signed-in users' vehicles and trips live on the server (durable storage); UD caches them for this page.
let UD={};const UK={evveh:'vehicles',evtrips:'trips'};
const uld=(k,d)=>guest()||UD[k]==null?d:UD[k];
function usv(k,v){if(guest())return;UD[k]=v;fetch('/api/data/'+UK[k],{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({list:v})}).then(rj).catch(e=>saveFail(e))}
function saveFail(e){$('#st').innerHTML='<span class="er">Could not save: '+esc(e.message)+'</span>';if(/session/i.test(e.message)){USER=null;$('#lerr').textContent='Your session ended. Sign in again.';$('#login').hidden=false}}
async function loadUD(){UD={};for(const k in UK){const j=await rj(await fetch('/api/data/'+UK[k]));UD[k]=j.list;
const old=ld('evu:'+USER.provider+':'+USER.id+':'+k,null);if(!j.list.length&&Array.isArray(old)&&old.length){UD[k]=old;await jpost0('/api/data/'+UK[k],old)}}} // carry over what this browser saved before
const jpost0=async(u,list)=>rj(await fetch(u,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({list})}));
const loadScript=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Could not load '+src));document.head.appendChild(s)});
async function tryLogin(f){$('#lerr').textContent='';try{await f()}catch(e){$('#lerr').textContent=e.message||'Sign-in failed'}}
async function loginGoogle(){if(!CFG.googleClientId)throw new Error('Google sign-in is not configured on the server.');if(!(window.google&&google.accounts))await loadScript('https://accounts.google.com/gsi/client');
const tok=await new Promise((res,rej)=>google.accounts.oauth2.initTokenClient({client_id:CFG.googleClientId,scope:'openid profile email',callback:r=>r.access_token?res(r.access_token):rej(new Error(r.error||'Google sign-in cancelled')),error_callback:e=>rej(new Error('Google sign-in cancelled'))}).requestAccessToken());
await signIn({provider:'google',token:tok})}
async function loginFb(){if(!CFG.facebookAppId)throw new Error('Facebook sign-in is not configured on the server.');if(!window.FB)await loadScript('https://connect.facebook.net/en_US/sdk.js');FB.init({appId:CFG.facebookAppId,version:'v19.0',cookie:true});
const r=await new Promise(res=>FB.login(res,{scope:'public_profile,email'}));if(!r.authResponse)throw new Error('Facebook sign-in cancelled');
await signIn({provider:'facebook',token:r.authResponse.accessToken})}
const loginGuest=()=>signIn({provider:'guest'});
async function signIn(b){const j=await jpost('/api/login',b);USER=j.user;await enter()}
async function signOut(){try{await fetch('/api/logout',{method:'POST'})}catch(e){}location.reload()}
async function enter(){if(!guest())await loadUD();$('#login').hidden=true;document.body.classList.toggle('guest',guest());
$('#who').innerHTML=(USER.pic?`<img src="${esc(USER.pic)}" alt="">`:'<i class="bi bi-person-circle"></i>')+'<span>'+esc(guest()?'Guest':USER.name)+'</span><i class="bi bi-box-arrow-right" title="Sign out"></i>';
vs=uld('evveh',[]).slice();if(!vs.length)vs=[DV];vi=0;rV();rT();locate(false);loadMaps().catch(e=>$('#st').textContent=e.message)}
(async function(){const d=new Date(Date.now()+36e5);d.setMinutes(0);$('#dep').value=new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,16);rW();rRows();
$('#res').addEventListener('click',e=>{if(e.target.closest('button,input,label,a'))return;const c=e.target.closest('[data-s],[data-w]');if(c)c.dataset.s!=null?openStop(+c.dataset.s):openWp(+c.dataset.w)});
$('#res').addEventListener('keydown',e=>{if(e.key=='Enter'&&e.target.matches('[data-s],[data-w]'))e.target.click()});
$('#dlg').addEventListener('click',e=>{if(e.target.id=='dlg')e.target.close()});
try{CFG=await(await fetch('/api/public-config')).json()}catch(e){$('#lerr').textContent='Cannot reach the server.'}
try{localStorage.removeItem('evsession')}catch(e){} // sessions are now a 1-day server cookie
try{const j=await rj(await fetch('/api/session'));if(j.user){USER=j.user;await enter()}}catch(e){USER=null;$('#lerr').textContent='Could not restore your session: '+e.message}})();
