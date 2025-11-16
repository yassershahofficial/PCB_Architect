import { spawn } from 'child_process'
import path from 'path'
import fs from 'fs'
import type { JobManager, JobStage } from './jobManager'
import { logError, logInfo } from '../logger'
import { LocalMockAdapter } from '../llm/localMockAdapter'
import { suggestComponents } from '../parts/suggester'

export class KiCadRunner {
  constructor(private opts: { jobsRoot: string; dockerImage?: string; send: (data: unknown) => void; jm: JobManager; spawnFn?: typeof spawn }) {}

  /**
   * Run a full job by launching the KiCad Docker container for each stage in order.
   * The job directory is mounted into the container at /work. KiCad scripts are expected at /work/scripts.
   *
   * LLM integration: produce structured intent/spec before schematic stage and write it into the job folder
   * (e.g., /work/jobs/<id>/spec.json) for scripts to consume.
   */
  async runJob(jobId: string) {
    const jobDir = path.join(this.opts.jobsRoot, jobId)
    fs.mkdirSync(jobDir, { recursive: true })

    const stages: JobStage[] = ['nlp', 'schematic', 'placement', 'routing', 'drc', 'export']
    for (const stage of stages) {
      if (stage === 'nlp') {
        // NLP intent parsing placeholder:
        // In v1, simulate an LLM call and persist its outputs for downstream scripts.
        // Replace this with a real local LLM adapter and schema.
        this.opts.jm.markStage(jobId, 'nlp', 'running')
        const specPath = path.join(jobDir, 'spec.json')
        // Parse prompt via local mock LLM and propose components via suggester
        const job = this.opts.jm.getJob(jobId)
        const prompt = job?.spec.prompt || ''
        const llm = new LocalMockAdapter()
        const designSpec = await llm.parseIntent(prompt)
        const suggested = suggestComponents(designSpec)
        const selectedComponents = (suggested.components || []).map(c => ({
          id: c.id, name: c.name, category: c.category
        }))
        fs.writeFileSync(specPath, JSON.stringify({
          designSpec,
          selectedComponents
        }))
        this.opts.jm.markStage(jobId, 'nlp', 'done')
        continue
      }
      await this.runStage(jobId, stage)
    }
    // Example artifacts
    this.opts.jm.addArtifact(jobId, 'board.kicad_pcb')
    this.opts.jm.addArtifact(jobId, 'gerbers.zip')
  }

  private runStage(jobId: string, stage: Exclude<JobStage, 'nlp'>) {
    const attemptRun = (attempt: number, maxAttempts: number, backoffMs: number): Promise<void> => {
      return new Promise<void>((resolve, reject) => {
      const jobDir = path.join(this.opts.jobsRoot, jobId)
      // Resolve repo scripts from backend working dir (backend/ → ../scripts/kicad)
      const scriptsDir = path.resolve(process.cwd(), '..', 'scripts', 'kicad')
      const image = this.opts.dockerImage ?? 'iot-pcb-gen:kicad'

      this.opts.jm.markStage(jobId, stage, 'running')
        this.opts.send({ type: 'log', level: 'info', jobId, message: `Running ${stage} (attempt ${attempt}/${maxAttempts})` })
        logInfo(`Running ${stage}`, { jobId, attempt, maxAttempts })

      // Launch the container with /work mounted to the job folder and /work/scripts mounted to repo scripts.
      // Mount parent (/work) first, then child (/work/scripts) to avoid the child being shadowed.
      const args = [
        'run', '--rm',
        '-v', `${jobDir}:/work`,
        '-v', `${scriptsDir}:/work/scripts`,
        image,
        stage,
      ]

      const sp = this.opts.spawnFn ?? spawn
      const proc = sp('docker', args, { stdio: ['ignore', 'pipe', 'pipe'] })
      proc.stdout.on('data', (chunk) => {
        this.opts.jm.progress(jobId, stage, undefined, chunk.toString())
      })
      proc.stderr.on('data', (chunk) => {
        this.opts.jm.progress(jobId, stage, undefined, chunk.toString())
      })
      proc.on('error', (err) => {
          const msg = String(err)
          logError(`Docker spawn error for ${stage}`, { jobId, msg })
          if (attempt < maxAttempts) {
            const wait = backoffMs * Math.pow(2, attempt - 1)
            this.opts.send({ type: 'log', level: 'warn', jobId, message: `Retrying ${stage} in ${wait}ms` })
            setTimeout(() => {
              attemptRun(attempt + 1, maxAttempts, backoffMs).then(resolve).catch(reject)
            }, wait)
          } else {
            this.opts.jm.markStage(jobId, stage, 'error', msg)
            this.opts.send({ type: 'job:error', jobId, stage, error: msg })
            reject(err)
          }
      })
      proc.on('close', (code) => {
        if (code === 0) {
          this.opts.jm.markStage(jobId, stage, 'done')
          resolve()
        } else {
            const msg = `docker exited with code ${code}`
            logError(msg, { jobId, stage, attempt })
            if (attempt < maxAttempts) {
              const wait = backoffMs * Math.pow(2, attempt - 1)
              this.opts.send({ type: 'log', level: 'warn', jobId, message: `Retrying ${stage} in ${wait}ms` })
              setTimeout(() => {
                attemptRun(attempt + 1, maxAttempts, backoffMs).then(resolve).catch(reject)
              }, wait)
            } else {
              this.opts.jm.markStage(jobId, stage, 'error', msg)
              reject(new Error(msg))
            }
        }
      })
      })
    }
    // 3 attempts with exponential backoff starting at 500ms
    return attemptRun(1, 3, 500)
  }
}


