export default { async fetch(request, env) {
 const url = new URL(request.url);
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
