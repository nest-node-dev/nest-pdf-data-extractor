import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { buildSampleInvoicePdf } from '../src/samples/sample-invoice';

async function main() {
  const dir = join(process.cwd(), 'samples');
  mkdirSync(dir, { recursive: true });
  const target = join(dir, 'sample-invoice.pdf');
  writeFileSync(target, await buildSampleInvoicePdf());
  console.log(`Wrote ${target}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
