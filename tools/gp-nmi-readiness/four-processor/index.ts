import {stage} from './stage.mjs';
import {routing} from './approved-routes.mjs';
Deno.serve((req: Request)=>stage(req,Deno.env,routing));
