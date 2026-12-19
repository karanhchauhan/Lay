// No credentials, valid OAuth state, real account data, or provider calls are used by this check.
const base='https://lay-project.example.invalid/functions/v1/anilist-oauth';
for(const [label,url,init,expected] of [
 ['public health',base,{},200],
 ['unauthenticated POST',base,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'status'})},401],
 ['callback without state',base+'/callback?code=fictional-invalid-code',{},400],
 ['foreign browser origin',base,{method:'POST',headers:{Origin:'https://invalid.example','Content-Type':'application/json'},body:'{}'},403],
]){
 const response=await fetch(url,{...init,signal:AbortSignal.timeout(12000)});
 if(label==='public health'){
  const date=Date.parse(response.headers.get('Date')??'');if(Number.isFinite(date))console.log(`Server/device clock difference: approximately ${Math.round((date-Date.now())/1000)} seconds.`);
  const health=await response.json();const current=health.version===2&&health.revision==='2026-10-15-owner-titles';
  console.log(`Owner-title deployment revision: ${current?'passed':'FAILED'}`);if(!current)process.exitCode=1;
 }
 console.log(`${label}: HTTP ${response.status} ${response.status===expected?'passed':'FAILED'}`);
 if(response.status!==expected)process.exitCode=1;
}
