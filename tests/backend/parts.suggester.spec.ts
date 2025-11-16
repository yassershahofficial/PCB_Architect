import { suggestComponents } from '../../backend/src/parts/suggester'
import { DesignSpec } from '../../backend/src/llm/adapter'

describe('parts suggester', () => {
  it('recommends student-friendly PSP parts', () => {
    const spec: DesignSpec = {
      raw: 'Build a handheld PSP-like console with Arduino Nano, ILI9341 2.2" TFT, KY-023 joystick, and buttons; USB-C power, 3.3V logic.',
      microcontroller: 'ARDUINO NANO',
      components: ['JOYSTICK', 'BUTTONS', 'ILI9341'],
      display: { type: 'TFT/LCD', sizeInches: 2.2 },
      power: { input: 'USB-C', voltage: '3.3V' },
      board: { min_mm: [60, 40], max_mm: [120, 80], layers: 2 }
    }
    const result = suggestComponents(spec)
    const ids = result.components.map(c => c.id)
    expect(ids).toEqual(expect.arrayContaining([
      'arduino-nano', 'ili9341-2.2', 'ky-023-joystick', 'tactile-6mm', 'usb-c-connector', 'ams1117-3v3-module', 'generic-passives'
    ]))
    const nano = result.components.find(c => c.id === 'arduino-nano')!
    expect(nano.footprint).toBeTruthy()
    expect(nano.supplierNeutralId).toBeTruthy()
    expect(Array.isArray(nano.replacements)).toBe(true)
  })
})


