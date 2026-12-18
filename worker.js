async function searchContracts(request, env) {
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='GET')return reply({error:'Method not allowed'},405);
 if(!env.SAM_API_KEY||!env.CONTRACT_SEARCH_TOKEN)return reply({error:'Live SAM search has not been configured. Use the official portals below.'},503);
 const token=request.headers.get('Authorization')||'';
 if(token!=='Bearer '+env.CONTRACT_SEARCH_TOKEN)return reply({error:'A valid search access code is required.'},401);
 const p=new URL(request.url).searchParams, code=p.get('code')||'484121', state=p.get('state')||'', kind=p.get('kind')||'o';
 if(!['484110','484121','484122','484220','484230','492110','488510'].includes(code)||!/^([A-Z]{2})?$/.test(state)||!['o','k','r','p'].includes(kind))return reply({error:'Invalid filters'},400);
 const days=Number(p.get('days')||90);if(![30,90,180].includes(days))return reply({error:'Invalid date range'},400);
 const now=new Date(), from=new Date(now.getTime()-days*86400000), fmt=d=>[String(d.getUTCMonth()+1).padStart(2,'0'),String(d.getUTCDate()).padStart(2,'0'),d.getUTCFullYear()].join('/');
 const u=new URL('https://api.sam.gov/opportunities/v2/search');
 for(const [k,v] of Object.entries({api_key:env.SAM_API_KEY,postedFrom:fmt(from),postedTo:fmt(now),ncode:code,ptype:kind,limit:'100',offset:'0'}))u.searchParams.set(k,v);
 if(state)u.searchParams.set('state',state);
 try {
 const r=await fetch(u,{signal:AbortSignal.timeout(25000)});
 if(r.status===404)return reply({items:[],total:0});
 if(!r.ok)return reply({error:'SAM.gov returned HTTP '+r.status+'. Check API credentials, quota or filters.'},502);
 const data=await r.json();
 if(!Array.isArray(data.opportunitiesData))return reply({error:'Unexpected response from SAM.gov'},502);
 const items=data.opportunitiesData.filter(x=>x.active==='Yes'&&/^[a-fA-F0-9]{32}$/.test(x.noticeId||'')&&Number.isFinite(Date.parse(x.responseDeadLine||x.responseDeadline||''))&&Date.parse(x.responseDeadLine||x.responseDeadline)>Date.now()).map(x=>({id:x.noticeId,title:x.title||'Untitled notice',agency:x.fullParentPathName||x.department||'',number:x.solicitationNumber||'',deadline:x.responseDeadLine||x.responseDeadline,type:x.type||'',posted:x.postedDate||'',setAside:x.typeOfSetAsideDescription||x.setAside||'',state:x.placeOfPerformance?.state?.code||'',source:'https://sam.gov/opp/'+x.noticeId+'/view'})).sort((a,b)=>Date.parse(a.deadline)-Date.parse(b.deadline));
 return reply({items,total:data.totalRecords??items.length,limit:100});
 }catch{return reply({error:'SAM.gov request failed or timed out. Use the official portal to check availability.'},502)}
}

const shipperFilters={warehouse:['["building"="warehouse"]','["industrial"="warehouse"]'],factory:['["industrial"="factory"]','["man_made"="works"]'],wholesale:['["shop"="wholesale"]','["office"="wholesale"]'],logistics:['["industrial"="logistics"]','["office"="logistics"]']};
const shipperCache=new Map();
let directoryBusy=false;
let nextDirectoryRequest=0;
async function searchShippers(request){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='GET')return reply({error:'Method not allowed'},405);
 const p=new URL(request.url).searchParams;
 const lat=Number(p.get('lat')),lon=Number(p.get('lon')),radius=Number(p.get('radius')),category=p.get('category');
 if(!p.get('lat')?.trim()||!p.get('lon')?.trim()||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||![5000,10000,20000].includes(radius)||!(category==='all'||Object.hasOwn(shipperFilters,category)))return reply({error:'Invalid search filters'},400);
 const key=JSON.stringify([lat.toFixed(4),lon.toFixed(4),radius,category]);
 const cached=shipperCache.get(key);
 if(cached&&Date.now()-cached.fetchedAt<600000)return reply({...cached,cached:true});
 if(directoryBusy||Date.now()<nextDirectoryRequest)return reply({error:'Directory temporarily busy. Please wait 30 seconds before retrying.'},429);
 nextDirectoryRequest=Date.now()+3000;
 directoryBusy=true;
 const work=(async()=>{
  const delta=radius/111320,lonDelta=delta/Math.max(.01,Math.cos(lat*Math.PI/180));
  const box=[Math.max(-90,lat-delta),Math.max(-180,lon-lonDelta),Math.min(90,lat+delta),Math.min(180,lon+lonDelta)].map(x=>x.toFixed(5)).join(',');
  const filters=category==='all'?Object.values(shipperFilters).flat():shipperFilters[category];
  const query='[out:json][timeout:15];('+filters.map(x=>'nwr'+x+'["name"]('+box+');').join('')+');out center 100;';
  const failures=[];
  for(const endpoint of ['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']){
   try{
    const url=new URL(endpoint);url.searchParams.set('data',query);
    const r=await fetch(url,{headers:{Accept:'application/json','User-Agent':'FreightCommand/1.0 (business prospect research)'},signal:AbortSignal.timeout(19000)});
    if(!r.ok){failures.push(url.hostname+': HTTP '+r.status);if(r.status===429){nextDirectoryRequest=Date.now()+60000;break}continue}
    const data=await r.json();
    if(!Array.isArray(data.elements)||data.remark){failures.push(url.hostname+': incomplete response');continue}
    const body={elements:data.elements.slice(0,100),fetchedAt:Date.now(),provider:url.hostname,cached:false};
    if(shipperCache.size>=100)shipperCache.delete(shipperCache.keys().next().value);
    shipperCache.set(key,body);
    return {status:200,body};
   }catch{failures.push(new URL(endpoint).hostname+': network or timeout')}
  }
  nextDirectoryRequest=Math.max(nextDirectoryRequest,Date.now()+30000);
  return {status:502,body:{error:'Directory unavailable ('+failures.join('; ')+'). No live results could be verified.'}};
 })();
 try{const result=await work;return reply(result.body,result.status)}finally{directoryBusy=false}
}

export default { async fetch(request, env) {
 const url = new URL(request.url);
 if (url.pathname === '/api/shippers') return searchShippers(request);
 if (url.pathname === '/api/contracts') return searchContracts(request, env);
 if (url.pathname === '/api/health') {
  if (request.method !== 'GET') return new Response('Method not allowed', {status:405,headers:{Allow:'GET'}});
  return Response.json({status:'ok', service:'freight-command'}, {headers:{'Cache-Control':'no-store'}});
 }
 if (url.pathname === '/api/db-health') {
  const headers = {'Cache-Control':'no-store'};
  if (request.method !== 'GET') return new Response('Method not allowed', {status:405,headers:{...headers,Allow:'GET'}});
  try {
   const row = await env.DB.prepare('SELECT 1 AS connected').first();
   if (row?.connected !== 1) throw new Error('Health check failed');
   return Response.json({status:'ok',database:'connected'}, {headers});
  } catch {
   return Response.json({status:'unavailable',database:'not verified'}, {status:503,headers});
  }
 }
 if (url.pathname.startsWith('/api/')) return new Response('Not found', {status:404});
 return env.ASSETS.fetch(request);
}};
