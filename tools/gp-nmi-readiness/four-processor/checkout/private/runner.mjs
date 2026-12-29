// This service has one private operation. The supervisor supplies a signed
// approval out of band. Donor JSON and HTTP headers cannot provide authority.
import { isDeepStrictEqual as same } from 'node:util';
import { boundary, held, assertPrivateScope as check } from './authority.mjs';
import { createCheckout } from '../server.mjs';
import { privateName, publicName } from '../../stage.mjs';

const operations = new Map([
  ['select gp_split_test.permission($1) as permit', 'permission'],
  ['select gp_split_test.prepare($1,$2,$3) as ok', 'prepare'],
  ...Object.entries({ start_checkout: 2, claim: 2, observe: 5, snapshot: 1, snapshot_by_checkout: 1 }).map(
    ([name, count]) => [
      'select gp_split_test.' +
        name +
        '(' +
        Array.from({ length: count }, (_, i) => '$' + (i + 1)).join(',') +
        ') as answer',
      name,
    ]
  ),
]);

export function createRunner(options) {
  const authorize = boundary(options, 'runner');
  const { query, readSecret, fetcher } = options;
  check(typeof readSecret === 'function' && typeof fetcher === 'function');
  return Object.freeze({
    async handle(envelope, request) {
      try {
        const { d, proof, guard, map } = await authorize(envelope);
        let ticket;
        async function step(name, parameters) {
          await guard();
          const rows = await query('select gp_split_private.step($1,$2,$3,$4::jsonb) as result', [
            ticket,
            proof,
            name,
            JSON.stringify(parameters),
          ]);
          check(rows.length === 1 && Object.hasOwn(rows[0], 'result'));
          return rows[0].result;
        }
        async function permission() {
          const permit = await step('permission', []);
          check(
            permit?.checkout === d.checkout &&
              permit.current === true &&
              permit.dispatch === true &&
              permit.privatePin === d.privatePin &&
              permit.publicPin === d.publicPin &&
              (d.purpose === 'gp-acceptance-once-v1'
                ? permit.saveCard === false
                : !Object.hasOwn(permit, 'saveCard')) &&
              permit.currency === d.currency &&
              same(permit.lines, d.lines)
          );
          return permit;
        }
        const handle = createCheckout({
          routing: map,
          async query(sql, args) {
            const op = operations.get(sql);
            check(op);
            if (op === 'permission') {
              ticket ??= args[0];
              check(ticket === args[0]);
              return [{ permit: await permission() }];
            }
            if (op === 'prepare') {
              check(ticket === args[0] && d.checkout === args[1]);
              const values = args.slice(1);
              if (d.purpose === 'gp-acceptance-once-v1') values.push('checkout-once-v1');
              return [{ ok: await step(op, values) }];
            }
            return [{ answer: await step(op, args) }];
          },
          async readSecret(name) {
            check(name === publicName || name === privateName);
            await permission();
            return readSecret(name);
          },
          async fetcher(url, init) {
            // The existing transport binds each sale and its Query to the
            // claimed leg. Verify the private handoff again at the wire boundary.
            await permission();
            await guard();
            return fetcher(url, init, permission);
          },
        });
        return await handle(request);
      } catch {
        return held();
      }
    },
  });
}
