import express from 'express'
import cors from 'cors'
import http from 'http'
import { registerRoutes } from './routes'
import { WsManager } from './wsManager'
import { JobManager } from './pcbPipeline/jobManager'
import { KiCadRunner } from './pcbPipeline/kicadRunner'
import path from 'path'
import { logInfo, logError } from './logger'

const app = express()
// Limit JSON body size to reduce abuse risk
app.use(express.json({ limit: '1mb' }))
// Restrict CORS if ORIGINS provided (comma-separated). Defaults to * for v1 dev.
const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : true }))

registerRoutes(app)

const server = http.createServer(app)
// WS for job progress streaming under /ws/jobs
const ws = new WsManager(server, { path: '/ws/jobs' })

// In-memory job manager and runner
const workRoot = path.resolve(process.cwd(), 'work')
const jm = new JobManager(workRoot, (payload) => {
  const jobId = (payload as any).jobId || 'default'
  ws.sendToSession(jobId, payload)
})
const runner = new KiCadRunner({
  jobsRoot: path.join(workRoot, 'jobs'),
  dockerImage: 'iot-pcb-gen:kicad',
  send: (msg) => {
    // broadcast on a session identified by jobId to avoid cross-talk
    const jobId = (msg as any).jobId || 'default'
    ws.sendToSession(jobId, msg)
  },
  jm,
})

// Create Job: POST /api/v1/generate
app.post('/api/v1/generate', async (req, res) => {
  try {
    // LLM plug point: validate and enrich spec using an LLM adapter before creating the job.
    // For v1, accept prompt and basic board hints as spec.
    const { prompt, board } = req.body || {}
    const { id } = jm.createJob({ prompt, board })
    ws.sendToSession(id, { type: 'job:created', jobId: id })

    // Fire-and-forget execution; stream events under session=jobId
    ;(async () => {
      try {
        jm.setStatus(id, 'running')
        await runner.runJob(id)
        jm.setStatus(id, 'complete')
        ws.sendToSession(id, { type: 'job:complete', jobId: id })
      } catch (err) {
        jm.setStatus(id, 'error', String(err))
        ws.sendToSession(id, { type: 'job:error', jobId: id, error: String(err) })
      }
    })()

    // Return both for compatibility with frontend expecting sessionId
    res.json({ ok: true, jobId: id, sessionId: id })
  } catch (e: any) {
    res.status(400).json({ ok: false, error: e?.message || 'invalid request' })
  }
})

// Get Job status: GET /api/v1/job/:id
app.get('/api/v1/job/:id', (req, res) => {
  const id = req.params.id
  const status = jm.getJobStatus(id)
  if (!status) return res.status(404).json({ ok: false, error: 'not_found' })
  res.json({ ok: true, job: status })
})

const PORT = process.env.PORT || 8000
server.listen(PORT, () => {
  logInfo(`Backend listening on http://localhost:${PORT}`)
})


