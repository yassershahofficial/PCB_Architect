import fs from 'fs'
import path from 'path'
import { DesignSpec } from '../llm/adapter'

type Part = { id: string; name: string; footprint: string; studentFriendly: boolean; [k: string]: unknown }
type PartsLibrary = {
  microcontrollers: Part[]
  displays: Part[]
  inputModules: Part[]
  drivers: Part[]
  power: Part[]
  generic: Part[]
}

function loadLibrary(): PartsLibrary {
  const p = path.resolve(__dirname, 'partsLibrary.json')
  const raw = fs.readFileSync(p, 'utf-8')
  return JSON.parse(raw)
}

export interface SuggestedComponent {
  id: string
  name: string
  justification: string
  category: 'microcontroller' | 'display' | 'input' | 'driver' | 'power' | 'generic'
  footprint?: string
  supplierNeutralId?: string
  replacements?: string[]
}

export interface SuggestResult {
  components: SuggestedComponent[]
  followUpQuestions: string[]
}

const disallowSMDOnly = (part: Part) =>
  !!part.studentFriendly && !/BGA|uBGA|CSP/i.test(String(part.footprint || ''))

export function suggestComponents(design: DesignSpec): SuggestResult {
  const lib = loadLibrary()
  const results: SuggestedComponent[] = []
  const followUps: string[] = []

  // Microcontroller selection
  const mcuPref = (design.microcontroller || design.microcontrollerCandidates?.[0] || '').toLowerCase()
  let pickedMcu: Part | undefined
  if (mcuPref.includes('nano')) pickedMcu = lib.microcontrollers.find(p => p.id === 'arduino-nano')
  else if (mcuPref.includes('arduino')) pickedMcu = lib.microcontrollers.find(p => p.id === 'arduino-nano')
  else if (mcuPref.includes('esp32')) pickedMcu = lib.microcontrollers.find(p => p.id === 'esp32-module')
  else if (mcuPref.includes('pico') || mcuPref.includes('rp2040')) pickedMcu = lib.microcontrollers.find(p => p.id === 'rp2040-pico')

  if (!pickedMcu) {
    // default to Arduino Nano for student-friendliness
    pickedMcu = lib.microcontrollers.find(p => p.id === 'arduino-nano')
    if (!design.microcontroller) {
      followUps.push('Confirm microcontroller: Arduino Nano vs ESP32 vs Pico?')
    }
  }
  if (pickedMcu && disallowSMDOnly(pickedMcu)) {
    results.push({
      id: pickedMcu.id,
      name: pickedMcu.name,
      category: 'microcontroller',
      justification: 'Student-friendly headers; easy programming and wiring.',
      footprint: String(pickedMcu.footprint || ''),
      supplierNeutralId: String((pickedMcu as any).supplierNeutralId || ''),
      replacements: Array.isArray((pickedMcu as any).replacements) ? (pickedMcu as any).replacements : []
    })
  }

  // Display selection
  if (design.display?.type === 'TFT/LCD' || /lcd|tft/i.test(design.raw || '')) {
    const ili = lib.displays.find(p => p.id === 'ili9341-2.2')
    if (ili && disallowSMDOnly(ili)) {
      results.push({
        id: ili.id,
        name: ili.name,
        category: 'display',
        justification: '2.2" ILI9341 TFT is common, SPI-based, and header-friendly.',
        footprint: String(ili.footprint || ''),
        supplierNeutralId: String((ili as any).supplierNeutralId || ''),
        replacements: Array.isArray((ili as any).replacements) ? (ili as any).replacements : []
      })
    } else {
      followUps.push('Specify TFT module (e.g., ILI9341 2.2").')
    }
  }

  // Input modules (joystick/buttons)
  if ((design.components || []).some(c => /JOYSTICK/i.test(c)) || /joystick|psp/i.test(design.raw || '')) {
    const joy = lib.inputModules.find(p => p.id === 'ky-023-joystick')
    if (joy && disallowSMDOnly(joy)) {
      results.push({
        id: joy.id,
        name: joy.name,
        category: 'input',
        justification: 'KY-023 is widely used and breadboard/through-hole friendly.',
        footprint: String(joy.footprint || ''),
        supplierNeutralId: String((joy as any).supplierNeutralId || ''),
        replacements: Array.isArray((joy as any).replacements) ? (joy as any).replacements : []
      })
    }
  }
  // Always suggest a few generic 6mm tact buttons for menu/reset
  const tact = lib.inputModules.find(p => p.id === 'tactile-6mm')
  if (tact && disallowSMDOnly(tact)) {
    results.push({
      id: tact.id,
      name: tact.name,
      category: 'input',
      justification: '6mm tactile buttons are easy to solder and useful for UI/reset.',
      footprint: String(tact.footprint || ''),
      supplierNeutralId: String((tact as any).supplierNeutralId || ''),
      replacements: Array.isArray((tact as any).replacements) ? (tact as any).replacements : []
    })
  }

  // Drivers (if user mentions motors)
  if (/motor|driver/i.test(design.raw || '')) {
    const drv = lib.drivers.find(p => p.id === 'l298n-module') || lib.drivers[0]
    if (drv && disallowSMDOnly(drv)) {
      results.push({
        id: drv.id,
        name: drv.name,
        category: 'driver',
        justification: 'Module form-factor; avoids SMD; suitable for classroom builds.',
        footprint: String(drv.footprint || ''),
        supplierNeutralId: String((drv as any).supplierNeutralId || ''),
        replacements: Array.isArray((drv as any).replacements) ? (drv as any).replacements : []
      })
    }
  }

  // Power recommendations
  if (!design.power?.input || /usb-?c/i.test(design.power?.input || design.raw || '')) {
    const usb = lib.power.find(p => p.id === 'usb-c-connector')
    if (usb && disallowSMDOnly(usb)) {
      results.push({
        id: usb.id,
        name: usb.name,
        category: 'power',
        justification: 'USB-C power input is robust; choose simple breakout-friendly footprint.',
        footprint: String(usb.footprint || ''),
        supplierNeutralId: String((usb as any).supplierNeutralId || ''),
        replacements: Array.isArray((usb as any).replacements) ? (usb as any).replacements : []
      })
    }
  }
  if ((design.power?.voltage || '').toUpperCase() === '3.3V' || /3\.3v/i.test(design.raw || '') || /esp32/i.test(design.raw || '')) {
    const reg = lib.power.find(p => p.id === 'ams1117-3v3-module')
    if (reg && disallowSMDOnly(reg)) {
      results.push({
        id: reg.id,
        name: reg.name,
        category: 'power',
        justification: 'AMS1117 3.3V module is common and easy to integrate.',
        footprint: String(reg.footprint || ''),
        supplierNeutralId: String((reg as any).supplierNeutralId || ''),
        replacements: Array.isArray((reg as any).replacements) ? (reg as any).replacements : []
      })
    }
  }
  if (/jst|battery/i.test(design.raw || '')) {
    const jst = lib.power.find(p => p.id === 'jst-ph-2')
    if (jst && disallowSMDOnly(jst)) {
      results.push({
        id: jst.id,
        name: jst.name,
        category: 'power',
        justification: 'JST-PH-2 is a common student battery connector.',
        footprint: String(jst.footprint || ''),
        supplierNeutralId: String((jst as any).supplierNeutralId || ''),
        replacements: Array.isArray((jst as any).replacements) ? (jst as any).replacements : []
      })
    }
  }

  // Always add generic passives
  const passives = lib.generic.find(p => p.id === 'generic-passives')
  if (passives) {
    results.push({
      id: passives.id,
      name: passives.name,
      category: 'generic',
      justification: 'Resistors and capacitors required for pull-ups, filtering, and debouncing.',
      footprint: String(passives.footprint || ''),
      supplierNeutralId: String((passives as any).supplierNeutralId || ''),
      replacements: Array.isArray((passives as any).replacements) ? (passives as any).replacements : []
    })
  }

  // Fallback for unknown components mentioned by user
  for (const c of design.components || []) {
    const found = results.find(r => r.name.toLowerCase().includes(c.toLowerCase()))
    if (!found) {
      followUps.push(`Clarify component "${c}": exact module name or specs?`)
    }
  }

  return { components: results, followUpQuestions: followUps }
}


