import { createMemberRenewalHandler, memberRenewalConfig } from './gateway.mjs';

Deno.serve(createMemberRenewalHandler(memberRenewalConfig((name: string) => Deno.env.get(name))));
