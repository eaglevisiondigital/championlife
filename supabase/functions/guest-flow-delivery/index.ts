import { createGuestDeliveryHandler, guestDeliveryConfig } from './worker.mjs';

Deno.serve(createGuestDeliveryHandler(guestDeliveryConfig((name: string) => Deno.env.get(name))));
