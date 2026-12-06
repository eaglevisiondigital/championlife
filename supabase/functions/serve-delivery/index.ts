import { createServeDeliveryHandler, serveDeliveryConfig } from './worker.mjs';

Deno.serve(createServeDeliveryHandler(serveDeliveryConfig((name: string) => Deno.env.get(name))));
