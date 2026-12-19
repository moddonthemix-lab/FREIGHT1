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


const workspaceCompanyId='freight-command-primary';
let workspaceKeyCache=null;
function workspaceConfig(env){
 const issuer=String(env.WORKSPACE_ACCESS_TEAM_DOMAIN||'').trim().replace(/\/$/,'');
 const aud=String(env.WORKSPACE_ACCESS_AUD||'').trim();
 if(!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/i.test(issuer)||!aud||aud.length>128)return null;
 return {issuer,aud};
}
function workspaceB64(value){if(!/^[A-Za-z0-9_-]+$/.test(value)||value.length%4===1)throw Error('Invalid token');const raw=atob(value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'='));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
function workspaceDecode(value){return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(workspaceB64(value)))}
async function workspaceKeys(config,kid){
 const now=Date.now(),prev=workspaceKeyCache;
 if(prev?.issuer===config.issuer&&prev.expires>now&&prev.keys.some(k=>k.kid===kid))return prev.keys;
 if(prev?.issuer===config.issuer&&prev.expires>now&&now-prev.fetchedAt<15000)return prev.keys;
 const r=await fetch(config.issuer+'/cdn-cgi/access/certs',{redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Signing keys unavailable');
 const data=await r.json();if(!Array.isArray(data.keys)||data.keys.length>50)throw Error('Invalid signing keys');
 const keys=data.keys.filter(k=>k&&k.kty==='RSA'&&typeof k.kid==='string'&&k.n&&k.e&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
 workspaceKeyCache={issuer:config.issuer,keys,expires:now+300000,fetchedAt:now};return keys;
}
async function workspaceIdentity(request,config){
 const jwt=request.headers.get('Cf-Access-Jwt-Assertion');if(!jwt||jwt.length>16000)throw Error('Access authentication required');
 const pieces=jwt.split('.');if(pieces.length!==3)throw Error('Invalid token');
 const [h,p,s]=pieces,header=workspaceDecode(h),claims=workspaceDecode(p),now=Math.floor(Date.now()/1000);
 if(header?.alg!=='RS256'||typeof header.kid!=='string'||!header.kid||header.kid.length>256||header.crit!==undefined)throw Error('Invalid JWT algorithm');
 if(claims?.type!=='app'||claims.iss!==config.issuer||!Array.isArray(claims.aud)||!claims.aud.includes(config.aud)||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+30||(claims.nbf!==undefined&&(!Number.isFinite(claims.nbf)||claims.nbf>now+30))||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>256||typeof claims.email!=='string'||!claims.email.includes('@')||claims.email.length>254)throw Error('Invalid Access claims');
 const keys=await workspaceKeys(config,header.kid),jwk=keys.find(k=>k.kid===header.kid);if(!jwk)throw Error('Unknown signing key');
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,workspaceB64(s),new TextEncoder().encode(h+'.'+p)))throw Error('Invalid signature');
 return {subject:claims.sub,email:claims.email.trim().toLowerCase()};
}
async function workspaceMember(env,identity){
 return env.DB.prepare('SELECT m.role, c.id, c.name, c.home_base, c.equipment, c.truck_count, c.service_area FROM members m JOIN companies c ON c.id=m.company_id WHERE m.company_id=? AND m.subject=? AND lower(m.email)=?').bind(workspaceCompanyId,identity.subject,identity.email).first()
}
function workspaceView(member,identity){return {authenticated:true,email:identity.email,role:member.role,company:{id:member.id,name:member.name,homeBase:member.home_base||'',equipment:member.equipment||'',truckCount:member.truck_count,serviceArea:member.service_area||''}}}
function workspaceProfileInput(input){
 const name=typeof input.name==='string'?input.name.trim():'',homeBase=typeof input.homeBase==='string'?input.homeBase.trim():'',equipment=typeof input.equipment==='string'?input.equipment.trim():'',serviceArea=typeof input.serviceArea==='string'?input.serviceArea.trim():'',truckCount=input.truckCount;
 if(!name||name.length>150||homeBase.length>150||equipment.length>100||serviceArea.length>250||typeof truckCount!=='number'||!Number.isInteger(truckCount)||truckCount<0||truckCount>100000)throw Error('Invalid profile');
 return {name,homeBase,equipment,truckCount,serviceArea}
}
async function workspaceRoute(request,env){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff'}});
 const path=new URL(request.url).pathname;
 if(!['/api/workspace/session','/api/workspace/bootstrap','/api/workspace/profile'].includes(path))return reply({error:'Not found'},404);
 if((path.endsWith('/session')&&request.method!=='GET')||(!path.endsWith('/session')&&request.method!=='POST'))return reply({error:'Method not allowed'},405);
 if(request.method==='POST'&&(request.headers.get('Origin')!==new URL(request.url).origin||!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')))return reply({error:'Same-origin JSON request required'},403);
 const config=workspaceConfig(env);if(!config)return reply({error:'Secure workspace is not configured.'},503);
 let identity;try{identity=await workspaceIdentity(request,config)}catch{return reply({error:'Valid Cloudflare Access authentication required.'},401)}
 const ownerEmail=String(env.WORKSPACE_OWNER_EMAIL||'').trim().toLowerCase();
 try{
  let member=await workspaceMember(env,identity);
  if(path.endsWith('/bootstrap')){
   if(member){if(!['owner','admin','member'].includes(member.role))return reply({error:'Workspace membership is not authorized.'},403);return reply(workspaceView(member,identity))}
   if(!ownerEmail||identity.email!==ownerEmail)return reply({error:'Only the configured initial owner may create the first workspace.'},403);
   // The D1 batch is atomic; an existing member prevents a second owner bootstrap.
   await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO companies (id,name,equipment) VALUES (?,?,?)').bind(workspaceCompanyId,'Freight Command','Flatbed'),
    env.DB.prepare("INSERT INTO members (company_id,subject,email,role) SELECT ?,?,?,'owner' WHERE NOT EXISTS (SELECT 1 FROM members WHERE company_id=?)").bind(workspaceCompanyId,identity.subject,identity.email,workspaceCompanyId)
   ]);
   member=await workspaceMember(env,identity);
   if(!member||member.role!=='owner')return reply({error:'Workspace already initialized; ask an administrator for access.'},403);
   return reply(workspaceView(member,identity));
  }
  if(!member||!['owner','admin','member'].includes(member.role)){
   const existing=await env.DB.prepare('SELECT 1 AS present FROM members WHERE company_id=? LIMIT 1').bind(workspaceCompanyId).first();
   return reply({error:'Authenticated but no company membership.',canBootstrap:!existing&&Boolean(ownerEmail)&&identity.email===ownerEmail},403)
  }
  if(path.endsWith('/profile')){
   if(!['owner','admin'].includes(member.role))return reply({error:'Owner or administrator role required.'},403);
   let input;try{input=workspaceProfileInput(await uberReadJson(request,8000))}catch{return reply({error:'Invalid company profile.'},400)}
   // Authorization is rechecked in the write statement to avoid a role-change race.
   const updated=await env.DB.prepare("UPDATE companies SET name=?,home_base=?,equipment=?,truck_count=?,service_area=? WHERE id=? AND EXISTS (SELECT 1 FROM members WHERE company_id=? AND subject=? AND lower(email)=? AND role IN ('owner','admin'))").bind(input.name,input.homeBase,input.equipment,input.truckCount,input.serviceArea,workspaceCompanyId,workspaceCompanyId,identity.subject,identity.email).run();
   if(updated.meta?.changes!==1)return reply({error:'Profile update not authorized.'},403);
   member=await workspaceMember(env,identity);if(!member)return reply({error:'Membership no longer available.'},403)
  }
  return reply(workspaceView(member,identity))
 }catch{return reply({error:'Workspace database unavailable. Verify the initial D1 migration.'},503)}
}

export default { async fetch(request, env) {
 const url = new URL(request.url);
 if (url.pathname.startsWith('/api/workspace/')) return workspaceRoute(request,env);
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
