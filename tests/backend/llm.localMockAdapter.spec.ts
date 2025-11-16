import { LocalMockAdapter } from '../../backend/src/llm/localMockAdapter'

describe('LocalMockAdapter', () => {
  it('parses a structured spec from common inputs', async () => {
    const llm = new LocalMockAdapter()
    const input1 = 'ESP32 with DHT22 and 0.96" OLED; USB-C power; roughly 70x50 mm'
    const spec1 = await llm.parseIntent(input1)
    expect(spec1.microcontroller).toBe('ESP32')
    expect(spec1.components?.includes('DHT22')).toBe(true)
    expect(Math.abs((spec1.display?.sizeInches ?? 0) - 0.96) < 0.01).toBe(true)
    expect(spec1.power?.input).toBe('USB-C')
    expect(spec1.board?.layers).toBe(2)
  })

  it('emits follow-up questions when missing details', async () => {
    const llm = new LocalMockAdapter()
    const input2 = 'Arduino console board with relay and GPS; power via barrel'
    const spec2 = await llm.parseIntent(input2)
    expect(spec2.components?.includes('RELAY')).toBe(true)
    expect(spec2.power?.input).toBe('Barrel-Jack')
    expect(Array.isArray(spec2.followUpQuestions) && spec2.followUpQuestions.length >= 1).toBe(true)
    expect(Array.isArray(spec2.microcontrollerCandidates) && spec2.microcontrollerCandidates.length >= 1).toBe(true)
  })

  it('returns candidate suggestions when ambiguous', async () => {
    const llm = new LocalMockAdapter()
    const input = 'Console with display and buttons; USB-C power'
    const spec = await llm.parseIntent(input)
    expect(Array.isArray(spec.microcontrollerCandidates)).toBe(true)
    expect(spec.components || spec.componentCandidates).toBeTruthy()
  })
})


