#!/usr/bin/env node
import { LocalMockAdapter } from '../llm/localMockAdapter'
import { suggestComponents } from './suggester'

async function main() {
  const input = process.argv.slice(2).join(' ').trim() ||
    'ESP32 with DHT22 and 0.96" OLED; USB-C power; roughly 70x50 mm'
  const llm = new LocalMockAdapter()
  const spec = await llm.parseIntent(input)
  const result = suggestComponents(spec)
  const bom = result.components.map(c => ({
    id: c.id,
    supplierNeutralId: c.supplierNeutralId,
    name: c.name,
    footprint: c.footprint,
    category: c.category,
    replacements: c.replacements || [],
    why: c.justification
  }))
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({ input, spec, bom, followUps: result.followUpQuestions }, null, 2))
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err)
  process.exit(1)
})


