import { preflight } from './read.mjs';
import { routing, permit } from './bound.mjs';

// A private maintenance request, separate from the public, nonpayable form.
Deno.serve(preflight(Deno.env, routing, permit));
