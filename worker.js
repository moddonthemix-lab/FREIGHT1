const contractCodes=['484110','484121','484122','484220','484230','492110','488510'];
const contractKinds=['o','k','r','p','s','a','all'];
const contractCache=new Map();
let samBusy=false;
async function searchContracts(request, env) {
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='GET')return reply({error:'Method not allowed'},405);
 if(!env.SAM_API_KEY||!env.CONTRACT_SEARCH_TOKEN)return reply({error:'Live SAM search has not been configured. Use the official portals below.'},503);
 const token=request.headers.get('Authorization')||'';
 if(token!=='Bearer '+env.CONTRACT_SEARCH_TOKEN)return reply({error:'A valid search access code is required.'},401);
 const p=new URL(request.url).searchParams,code=p.get('code')??'484121',state=(p.get('state')||'').toUpperCase(),kind=p.get('kind')||'all',title=(p.get('title')||'').trim();
 const days=Number(p.get('days')||90),page=Number(p.get('page')||0),limit=100;
 if((code&&!contractCodes.includes(code))||!/^([A-Z]{2})?$/.test(state)||!contractKinds.includes(kind)||title.length>100||(!code&&!title)||![30,90,180,365].includes(days)||!Number.isInteger(page)||page<0||page>99)return reply({error:'Invalid filters. Select a freight category or enter a title keyword.'},400);
 const now=new Date(),from=new Date(now.getTime()-days*86400000),fmt=d=>[String(d.getUTCMonth()+1).padStart(2,'0'),String(d.getUTCDate()).padStart(2,'0'),d.getUTCFullYear()].join('/');
 const key=JSON.stringify([code,state,kind,title.toLowerCase(),days,page,fmt(now)]);
 const cached=contractCache.get(key);
 if(cached&&Date.now()-cached.fetchedAt<300000)return reply({...cached,cached:true});
 if(samBusy)return reply({error:'Another SAM search is running. Please wait and try again.'},429);
 const u=new URL('https://api.sam.gov/opportunities/v2/search');
 for(const [k,v] of Object.entries({api_key:env.SAM_API_KEY,postedFrom:fmt(from),postedTo:fmt(now),limit:String(limit),offset:String(page)}))u.searchParams.set(k,v);
 if(code)u.searchParams.set('ncode',code);
 if(title)u.searchParams.set('title',title);
 if(state)u.searchParams.set('state',state);
 if(kind==='all')for(const t of ['o','k','r','p','s'])u.searchParams.append('ptype',t);else u.searchParams.set('ptype',kind);
 const history=kind==='a';
 samBusy=true;
 try {
 const r=await fetch(u,{signal:AbortSignal.timeout(25000)});
 if(r.status!==404&&!r.ok)return reply({error:r.status===429?'SAM.gov request limit reached. Wait for your quota to reset.':'SAM.gov returned HTTP '+r.status+'. Check API credentials, quota or filters.'},r.status===429?429:502);
 const data=r.status===404?{opportunitiesData:[],totalRecords:0}:await r.json();
 if(!Array.isArray(data.opportunitiesData)&&Number(data.totalRecords)!==0)return reply({error:'Unexpected response from SAM.gov'},502);
 const raw=Array.isArray(data.opportunitiesData)?data.opportunitiesData:[],total=Number(data.totalRecords);
 if(!Number.isFinite(total)||total<0)return reply({error:'Unexpected source result count from SAM.gov'},502);
 const items=[],seen=new Set();let excluded=0;
 for(const x of raw){
  const id=x.noticeId,deadline=x.responseDeadLine||x.responseDeadline||x.reponseDeadLine||'',deadlineTime=Date.parse(deadline),noticeType=String(x.type||''),early=/sources sought|pre.?solicitation|special notice/i.test(noticeType),isAward=/award notice/i.test(noticeType);
  if(!/^[a-fA-F0-9]{32}$/.test(id||'')||seen.has(id)){excluded++;continue}
  const active=String(x.active).toLowerCase()==='yes',future=Number.isFinite(deadlineTime)&&deadlineTime>now.getTime();
  if(history?!isAward:(!active||isAward||(!future&&!(early&&!deadline)))){excluded++;continue}
  seen.add(id);
  const award=history&&x.award&&typeof x.award==='object'?{amount:x.award.amount??null,date:x.award.date||'',number:x.award.number||'',awardee:x.award.awardee?.name||''}:null;
  const classification=history?'Award history':early?'Market research / early notice':'Future response deadline';
  items.push({id,title:x.title||'Untitled notice',agency:x.fullParentPathName||x.department||'',number:x.solicitationNumber||'',deadline,type:noticeType,posted:x.postedDate||'',naics:x.naicsCode||'',setAside:x.typeOfSetAsideDescription||x.setAside||'',state:x.placeOfPerformance?.state?.code||'',source:'https://sam.gov/opp/'+id+'/view',classification,award,active});
 }
 items.sort((a,b)=>history?String(b.award?.date||b.posted).localeCompare(String(a.award?.date||a.posted)):(Date.parse(a.deadline)||Infinity)-(Date.parse(b.deadline)||Infinity));
 const body={items,total,limit,page,received:raw.length,excluded,hasNext:(page+1)*limit<total&&raw.length>0&&page<99,history,fetchedAt:Date.now(),cached:false};
 if(contractCache.size>=60)contractCache.delete(contractCache.keys().next().value);contractCache.set(key,body);
 return reply(body);
 }catch{return reply({error:'SAM.gov request failed or timed out. Use the official portal to check availability.'},502)}finally{samBusy=false}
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


const uberEquipment=['FLAT_BED','VAN','REFRIGERATED','POWER_ONLY','DECK','CONESTOGA'];
const uberSandboxScope='freight.carriers.loads';
let uberTokenCache=null,uberSearching=false,uberNextSearch=0;
function uberSearchPayload(input,now=Date.now()){
 const point=(lat,lon,radius)=>typeof lat==='number'&&typeof lon==='number'&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180&&(lat!==0||lon!==0)&&[50,100,200].includes(radius)?{center_location:{latitude:lat,longitude:lon},radius}:null;
 const source=point(input.lat,input.lon,input.radius),destination=input.destination==null?null:point(input.destination.lat,input.destination.lon,input.destination.radius);
 const start=input.start,end=input.end,equipment=input.equipment,cursor=input.cursor;
 if(!source||(input.destination!=null&&!destination)||!uberEquipment.includes(equipment)||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<now-15*60000||start>now+14*86400000||end<=start||end-start>7*86400000||end<=now||(cursor!=null&&(typeof cursor!=='string'||cursor.length>12000)))throw Error('Invalid search filters. Choose a valid location, equipment, and pickup window of up to seven days.');
 const payload={carrier_load_search_filters:{source_filter:source,equipment_filter:{equipment_types:[equipment]},start_time_filter:{date_start:start,date_end:end}},page_size:25,sort_type:'DEADHEAD'};
 if(destination)payload.carrier_load_search_filters.destination_filter=destination;if(cursor)payload.continuous_token=cursor;return payload
}
async function uberReadJson(request,max=18000){const reader=request.body?.getReader();if(!reader)throw Error('Missing request');let total=0,parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();throw Error('Request too large')}parts.push(value)}const bytes=new Uint8Array(total);let at=0;for(const part of parts){bytes.set(part,at);at+=part.byteLength}const input=JSON.parse(new TextDecoder().decode(bytes));if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid request');return input}finally{reader.releaseLock()}}
function uberSafeResult(raw){const txt=(v,n=250)=>typeof v==='string'?v.slice(0,n):'';const time=v=>{const t=typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'?Date.parse(v):NaN;return Number.isFinite(t)&&Math.abs(t)<=8640000000000000?new Date(t).toISOString():''};
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.carrier_loads))throw Error('Invalid response');
 const items=[],ids=new Set();for(const x of raw.carrier_loads.slice(0,25)){if(!x||typeof x!=='object'||typeof x.carrier_load_id!=='string'||!x.carrier_load_id||!Array.isArray(x.stops)||ids.has(x.carrier_load_id))continue;ids.add(x.carrier_load_id);const p=x.carrier_load_properties||{};
 items.push({id:txt(x.carrier_load_id),reference:txt(x.carrier_load_external_id),equipment:txt(x.trailer_type),price:txt(p.price),distance:txt(p.distance),weight:txt(p.weight),ratePerDistance:txt(p.rate_per_distance),pickupDeadhead:txt(x.dead_head),dropoffDeadhead:txt(x.drop_off_dead_head),stops:x.stops.filter(s=>s&&typeof s==='object').slice(0,50).map(s=>({location:txt(s.location_text),type:txt(s.stop_task_type),appointmentStart:time(s.appointment_start_time),appointmentEnd:time(s.appointment_end_time),commodity:txt(s.commodity)}))});
 }return {items,cursor:typeof raw.continuous_token==='string'&&raw.continuous_token.length<=12000?raw.continuous_token:'',received:raw.carrier_loads.length};
}
async function uberSandboxSearch(request,env){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 if(env.UBER_SANDBOX_ENABLED!=='true'||!env.UBER_SANDBOX_CLIENT_ID||!env.UBER_SANDBOX_CLIENT_SECRET||env.UBER_SANDBOX_SCOPE!==uberSandboxScope||typeof env.UBER_SEARCH_ACCESS_CODE!=='string'||env.UBER_SEARCH_ACCESS_CODE.length<32)return reply({error:'Uber sandbox search is not configured. Wait for approved client credentials and scope.'},503);
 if(request.headers.get('Authorization')!=='Bearer '+env.UBER_SEARCH_ACCESS_CODE)return reply({error:'A valid sandbox search access code is required.'},401);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return reply({error:'JSON required'},415);
 let payload;try{payload=uberSearchPayload(await uberReadJson(request))}catch{return reply({error:'Invalid search request. Check locations, equipment, radius, and pickup dates.'},400)}
 if(uberSearching||Date.now()<uberNextSearch)return reply({error:'Please wait before another sandbox search.'},429);
 uberSearching=true;uberNextSearch=Date.now()+3000;
 try{
  // Only the provider-approved application scope; user-delegated OAuth is deliberately unsupported until approved and implemented.
  let token=uberTokenCache&&uberTokenCache.clientId===env.UBER_SANDBOX_CLIENT_ID&&uberTokenCache.expiresAt>Date.now()?uberTokenCache.token:'';
  if(!token){
   const oauth=await fetch('https://login.uber.com/oauth/v2/token',{method:'POST',redirect:'error',headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},body:new URLSearchParams({client_id:env.UBER_SANDBOX_CLIENT_ID,client_secret:env.UBER_SANDBOX_CLIENT_SECRET,grant_type:'client_credentials',scope:env.UBER_SANDBOX_SCOPE}),signal:AbortSignal.timeout(15000)});
   if(!oauth.ok){if(oauth.status===429)uberNextSearch=Date.now()+60000;return reply({error:'Uber OAuth returned HTTP '+oauth.status+'. Check approved sandbox credentials and scope.'},oauth.status===429?429:502)}
   const auth=await oauth.json();if(typeof auth.access_token!=='string'||!auth.access_token||String(auth.token_type).toLowerCase()!=='bearer')return reply({error:'Uber OAuth did not return a usable bearer token.'},502);
   token=auth.access_token;const expires=Number(auth.expires_in);uberTokenCache=Number.isFinite(expires)&&expires>60?{clientId:env.UBER_SANDBOX_CLIENT_ID,token,expiresAt:Date.now()+Math.min(expires-60,3600)*1000}:null;
  }
  const result=await fetch('https://sandbox-api.uber.com/v1/freight/carriers/loads/search',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Accept:'application/json',Authorization:'Bearer '+token},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
  if(!result.ok){if(result.status===401||result.status===403)uberTokenCache=null;if(result.status===429)uberNextSearch=Date.now()+60000;return reply({error:'Uber sandbox search returned HTTP '+result.status+'. Verify sandbox access, scope and filters.'},result.status===429?429:502)}
  const clean=uberSafeResult(await result.json());return reply({...clean,environment:'sandbox',fetchedAt:new Date().toISOString()});
 }catch{return reply({error:'Uber sandbox request failed or returned an unexpected response.'},502)}finally{uberSearching=false}
}

export default { async fetch(request, env) {
 const url = new URL(request.url);
 if (url.pathname === '/api/uber-sandbox/search') return uberSandboxSearch(request,env);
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
