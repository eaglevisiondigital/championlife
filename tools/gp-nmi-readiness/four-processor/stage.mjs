import {project,origin,plan,exampleLines} from './plan.mjs';
// Only key existence. No secret read, gateway call, card UI, DB write, auth
// cookie, donor inputs or execution path, even after both names exist.
export const privateName='GP_GIVING_1370202_TEST_MODE_PRIVATE_API_KEY';
export const publicName='GP_GIVING_1370202_TEST_MODE_PUBLIC_TOKENIZATION_KEY';
export async function stage(req,env,config) {
  const deny=()=>new Response(null,{status:403});
  if(req.method!=='GET'||req.headers.get('origin')!==origin||
    new URL(req.url).search||env.get('SUPABASE_URL')!==project)return deny();
  try{
    const plans=[];
    for(const all of [false,true]){
      const result=await plan(config,crypto.randomUUID(),exampleLines(all));
      plans.push({order:result.order,legs:result.legs.map(({code,amount_minor,currency,destination})=>
        ({code,amount_minor,currency,destination}))});
    }
    const gated=!(env.has(privateName)&&env.has(publicName));
    return Response.json({stage:gated?'keys_required':'recheck_test_mode',plans,
      simulated:true,payable:false,submissions:0,tokenizations:0},
      {headers:{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff'}});
  }catch{return deny()}
}
