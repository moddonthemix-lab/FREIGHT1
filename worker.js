export default { async fetch(request, env) {
 const url = new URL(request.url);
 if (url.pathname === '/api/health') {
  if (request.method !== 'GET') return new Response('Method not allowed', {status:405,headers:{Allow:'GET'}});
  return Response.json({status:'ok', service:'freight-command'}, {headers:{'Cache-Control':'no-store'}});
 }
 if (url.pathname.startsWith('/api/')) return new Response('Not found', {status:404});
 return env.ASSETS.fetch(request);
}};
