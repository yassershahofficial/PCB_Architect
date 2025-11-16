import { EventEmitter } from 'events'
import { KiCadRunner } from '../../backend/src/pcbPipeline/kicadRunner'
import { JobManager } from '../../backend/src/pcbPipeline/jobManager'
import path from 'path'
import fs from 'fs'
import os from 'os'

function tmpWork() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iot-pcb-gen-work-'))
  fs.mkdirSync(path.join(dir, 'jobs'), { recursive: true })
  return dir
}

function makeSpawner(successOnAttempt = 1) {
  let attempts = 0
  return function spawnMock(_cmd: string, _args: string[], _opts: any) {
    attempts += 1
    const ee: any = new EventEmitter()
    // emit some stdout progress
    setTimeout(() => ee.emit('stdout', Buffer.from('progress')), 0)
    // emulate child_process interface
    ee.stdout = new EventEmitter()
    ee.stderr = new EventEmitter()
    setTimeout(() => {
      ee.stdout.emit('data', Buffer.from(`attempt ${attempts}`))
    }, 0)
    setTimeout(() => {
      if (attempts >= successOnAttempt) {
        ee.emit('close', 0)
      } else {
        ee.emit('close', 1)
      }
    }, 5)
    return ee
  }
}

describe('KiCadRunner', () => {
  it('retries on failure and emits progress', async () => {
    const work = tmpWork()
    const events: any[] = []
    const jm = new JobManager(work, (e) => events.push(e))
    const runner = new KiCadRunner({
      jobsRoot: path.join(work, 'jobs'),
      dockerImage: 'mock',
      send: () => {},
      jm,
      spawnFn: makeSpawner(2) as any
    })
    const { id } = jm.createJob({ prompt: 'test' })
    await runner.runJob(id)
    const hasProgress = events.some(e => e.event === 'stage:progress')
    const hasComplete = events.some(e => e.event === 'stage:complete' && e.stage === 'export')
    expect(hasProgress).toBe(true)
    expect(hasComplete).toBe(true)
  }, 10000)
})


