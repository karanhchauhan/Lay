// Uses only the app's public project key. Never signs in or selects user records.
const base=process.env.EXPO_PUBLIC_SUPABASE_URL;
const key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if(base!=='https://lay-project.example.invalid'||!key)throw new Error('Lay public environment is required.');
for(const [name,body] of [
 ['lay_nearby_presence',{p_action:'list',p_cell:'broad1:2180:2000'}],
 ['lay_nearby_prune',{}],
]){
 const response=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 console.log(`${name}: unsigned HTTP ${response.status} ${response.status===401?'passed':'FAILED'}`);
 if(response.status!==401)process.exitCode=1;
}
