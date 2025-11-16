import { DesignSpec, LLMAdapter } from './adapter'

const KNOWN_MCUS = ['esp32', 'arduino', 'arduino nano', 'arduino uno', 'raspberry pi', 'rp2040', 'stm32']
const KNOWN_COMPONENTS = [
  'dht22', 'ds18b20', 'bme280', 'mpu6050', 'hx711',
  'oled', 'tft', 'lcd', 'neopixel', 'ws2812', 'l9110', 'a4988', 'drv8825', 'relay', 'gps', 'sd card'
]

function extractNumberLikeInches(text: string): number | undefined {
  const re = /(\d+(?:\.\d+)?)\s*(?:\"|in|inch|inches)/i
  const m = text.match(re)
  if (m) return parseFloat(m[1])
  return undefined
}

function extractBoardSize(text: string): { min?: [number, number]; max?: [number, number] } | undefined {
  // patterns like 60x40 mm, 70×50mm, 100 x 70 mm
  const re = /(\d{2,3})\s*[x×]\s*(\d{2,3})\s*mm/i
  const m = text.match(re)
  if (m) {
    const w = parseInt(m[1], 10)
    const h = parseInt(m[2], 10)
    return { min: [Math.min(w, h), Math.min(w, h)], max: [Math.max(w, h), Math.max(w, h)] }
  }
  if (/credit[- ]?card/i.test(text)) {
    // roughly 85x54mm
    return { min: [60, 40], max: [85, 54] }
  }
  return undefined
}

function extractVoltage(text: string): string | undefined {
  const m = text.match(/\b(3\.3v|5v|12v|9v)\b/i)
  return m?.[1]?.toUpperCase()
}

function extractPowerInput(text: string): string | undefined {
  if (/usb-?c/i.test(text)) return 'USB-C'
  if (/microusb|micro-?usb/i.test(text)) return 'Micro-USB'
  if (/\bbarrel\b|\bdc jack\b/i.test(text)) return 'Barrel-Jack'
  return undefined
}

export class LocalMockAdapter implements LLMAdapter {
  async parseIntent(chatTranscript: string): Promise<DesignSpec> {
    const raw = chatTranscript || ''
    const text = raw.toLowerCase()

    // Schema-first defaults
    const defaultBoardMin: [number, number] = [60, 40]
    const defaultBoardMax: [number, number] = [120, 80]
    const spec: DesignSpec = {
      raw,
      board: { min_mm: defaultBoardMin, max_mm: defaultBoardMax, layers: 2 },
      followUpQuestions: [],
    }

    // board type classification (non-exclusive)
    if (/arduino/i.test(raw)) spec.boardType = 'arduino-compatible'
    else if (/esp32/i.test(raw)) spec.boardType = 'esp32-breakout'
    else if (/raspberry\s*pi/i.test(raw)) spec.boardType = 'rpi-compatible'

    // microcontroller candidates
    const mcuMatches = KNOWN_MCUS.filter((k) => text.includes(k))
    if (mcuMatches.length === 1) {
      spec.microcontroller = mcuMatches[0].toUpperCase()
    } else if (mcuMatches.length > 1) {
      spec.microcontrollerCandidates = mcuMatches.map((m) => m.toUpperCase())
    } else {
      spec.microcontrollerCandidates = ['ESP32', 'ARDUINO UNO', 'RP2040'] // deterministic priority
    }

    // component candidates (collect, dedupe, deterministic sort)
    const componentsFound = KNOWN_COMPONENTS.filter((c) => text.includes(c)).map((c) => c.toUpperCase())
    if (componentsFound.length) {
      // treat found components as definitive (no ambiguity in simple keyword presence)
      spec.components = Array.from(new Set(componentsFound))
    } else {
      spec.componentCandidates = ['DHT22', 'BME280', 'OLED', 'RELAY']
    }

    // display
    const size = extractNumberLikeInches(raw)
    const mentionsOLED = /oled/i.test(raw)
    const mentionsTFTLCD = /tft|lcd/i.test(raw)
    if (size) {
      spec.display = { sizeInches: size, type: mentionsOLED ? 'OLED' : (mentionsTFTLCD ? 'TFT/LCD' : undefined) }
      if (!spec.display.type) spec.displayTypeCandidates = ['OLED', 'TFT/LCD']
    } else if (mentionsOLED || mentionsTFTLCD) {
      spec.display = { type: mentionsOLED ? 'OLED' : 'TFT/LCD' }
    }

    // power
    const powerInput = extractPowerInput(raw)
    const voltage = extractVoltage(raw)
    if (powerInput || voltage) {
      spec.power = { input: powerInput, voltage }
    } else {
      spec.powerInputCandidates = ['USB-C', 'Micro-USB', 'Barrel-Jack']
      spec.voltageCandidates = ['5V', '3.3V']
    }

    // board size constraints
    const sz = extractBoardSize(raw)
    if (sz?.min && sz?.max) {
      spec.board = { min_mm: sz.min, max_mm: sz.max, layers: 2 }
    }

    // follow-up questions (explicit and short)
    if (!spec.microcontroller && (!spec.microcontrollerCandidates || spec.microcontrollerCandidates.length === 0)) {
      spec.followUpQuestions?.push('Which microcontroller? ESP32 / Arduino / RP2040?')
    } else if (!spec.microcontroller) {
      spec.followUpQuestions?.push(`Pick a microcontroller: ${spec.microcontrollerCandidates?.slice(0, 3).join(', ')}`)
    }
    if (!spec.components) {
      spec.followUpQuestions?.push('List sensors/actuators/displays (e.g., DHT22, OLED).')
    }
    if (!spec.power?.input) {
      spec.followUpQuestions?.push('Preferred power input: USB-C, Micro-USB, or Barrel Jack?')
    }
    if (!spec.power?.voltage) {
      spec.followUpQuestions?.push('Target logic voltage: 3.3V or 5V?')
    }
    if (!size && spec.display?.type) {
      spec.followUpQuestions?.push('What display size in inches (e.g., 0.96")?')
    }

    return spec
  }
}


