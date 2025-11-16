import fs from 'fs'
import path from 'path'
import crypto from 'crypto'

export type JobStage =
  | 'nlp'
  | 'schematic'
  | 'placement'
  | 'routing'
  | 'drc'
  | 'export'

export type JobStatus = 'queued' | 'running' | 'error' | 'complete'

export interface JobSpec {
  // Minimal v1 schema; extend as LLM integration matures
  prompt: string
  board?: { min_mm?: [number, number]; max_mm?: [number, number]; layers?: number }
}

export interface JobRecord {
  id: string
  spec: JobSpec
  status: JobStatus
  createdAt: number
  updatedAt: number
  stages: { name: JobStage; status: 'pending' | 'running' | 'done' | 'error'; message?: string }[]
  artifacts: string[]
  error?: string
}

export class JobManager {
  private jobs = new Map<string, JobRecord>()
  private queue: string[] = []
  private workingDir: string
  private emitFn?: (payload: unknown) => void

  constructor(workRoot: string, emitFn?: (payload: unknown) => void) {
    this.workingDir = path.resolve(workRoot)
    fs.mkdirSync(this.workingDir, { recursive: true })
    fs.mkdirSync(this.jobsRoot(), { recursive: true })
    this.emitFn = emitFn
  }

  private jobsRoot() {
    return path.join(this.workingDir, 'jobs')
  }

  private generateJobId() {
    return crypto.randomBytes(8).toString('hex')
  }

  private validateSpec(spec: Partial<JobSpec>): asserts spec is JobSpec {
    if (!spec || typeof spec.prompt !== 'string' || !spec.prompt.trim()) {
      throw new Error('Invalid spec: prompt is required')
    }
  }

  createJob(specInput: Partial<JobSpec>) {
    this.validateSpec(specInput)
    const id = this.generateJobId()
    const spec: JobSpec = {
      prompt: specInput.prompt,
      board: specInput.board ?? { min_mm: [60, 40], max_mm: [120, 80], layers: 2 },
    }
    const jobFolder = path.join(this.jobsRoot(), id)
    fs.mkdirSync(jobFolder, { recursive: true })

    const now = Date.now()
    const record: JobRecord = {
      id,
      spec,
      status: 'queued',
      createdAt: now,
      updatedAt: now,
      stages: [
        { name: 'nlp', status: 'pending' },
        { name: 'schematic', status: 'pending' },
        { name: 'placement', status: 'pending' },
        { name: 'routing', status: 'pending' },
        { name: 'drc', status: 'pending' },
        { name: 'export', status: 'pending' },
      ],
      artifacts: [],
    }
    this.jobs.set(id, record)
    this.queue.push(id)
    return { id, folder: jobFolder }
  }

  dequeue(): string | undefined {
    return this.queue.shift()
  }

  getJob(jobId: string): JobRecord | undefined {
    return this.jobs.get(jobId)
  }

  getJobStatus(jobId: string) {
    const job = this.jobs.get(jobId)
    if (!job) return null
    return {
      id: job.id,
      status: job.status,
      stages: job.stages,
      artifacts: job.artifacts,
      error: job.error,
      updatedAt: job.updatedAt,
    }
  }

  private emit(payload: Record<string, unknown>) {
    try {
      this.emitFn?.({ ...payload, timestamp: Date.now() })
    } catch {
      // ignore emit errors
    }
  }

  markStage(jobId: string, stage: JobStage, status: 'running' | 'done' | 'error', message?: string) {
    const job = this.jobs.get(jobId)
    if (!job) return
    const s = job.stages.find((st) => st.name === stage)
    if (s) {
      s.status = status
      s.message = message
    }
    job.updatedAt = Date.now()
    if (status === 'running') {
      this.emit({ event: 'stage:start', jobId, stage })
    } else if (status === 'done') {
      this.emit({ event: 'stage:complete', jobId, stage, artifacts: job.artifacts.slice() })
    } else if (status === 'error') {
      this.emit({ event: 'stage:error', jobId, stage, message })
    }
  }

  setStatus(jobId: string, status: JobStatus, error?: string) {
    const job = this.jobs.get(jobId)
    if (!job) return
    job.status = status
    job.updatedAt = Date.now()
    if (error) job.error = error
    if (status === 'running') {
      this.emit({ event: 'job:start', jobId })
    } else if (status === 'complete') {
      this.emit({ event: 'job:complete', jobId, artifacts: job.artifacts.slice() })
    } else if (status === 'error') {
      this.emit({ event: 'job:error', jobId, message: error })
    }
  }

  addArtifact(jobId: string, relativePath: string) {
    const job = this.jobs.get(jobId)
    if (!job) return
    job.artifacts.push(relativePath)
    job.updatedAt = Date.now()
    this.emit({ event: 'artifact:add', jobId, path: relativePath })
  }

  progress(jobId: string, stage: JobStage, percent?: number, message?: string) {
    this.emit({ event: 'stage:progress', jobId, stage, percent, message })
  }
}


