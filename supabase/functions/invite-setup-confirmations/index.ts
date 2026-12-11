import { createInviteSetupConfirmationWorker, inviteSetupConfirmationConfig } from './worker.mjs';

Deno.serve(createInviteSetupConfirmationWorker(inviteSetupConfirmationConfig((name: string) => Deno.env.get(name))));
