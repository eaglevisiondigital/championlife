import { createKidsContactEmailWorker, kidsContactEmailConfig } from './worker.mjs';

Deno.serve(createKidsContactEmailWorker(kidsContactEmailConfig(
  (name: string) => Deno.env.get(name),
)));
