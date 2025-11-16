import os from 'os'
import fs from 'fs'
import path from 'path'
import { JobManager } from '../../backend/src/pcbPipeline/jobManager'

function makeTempDir(prefix: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`))
  return dir
}

describe('JobManager', () => {
  it('creates a job and returns status', () => {
    const work = makeTempDir('iot-pcb-gen-work')
    const jm = new JobManager(work)
    const { id, folder } = jm.createJob({ prompt: 'ESP32 + DHT22 + OLED' })
    expect(id).toBeTruthy()
    expect(fs.existsSync(folder)).toBe(true)
    const status = jm.getJobStatus(id)!
    expect(status.status).toBe('queued')
    expect(Array.isArray(status.stages)).toBe(true)
  })

  it('rejects invalid prompts', () => {
    const work = makeTempDir('iot-pcb-gen-work')
    const jm = new JobManager(work)
    expect(() => jm.createJob({ prompt: '   ' })).toThrow()
  })
})


