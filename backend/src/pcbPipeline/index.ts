import { JobManager } from './jobManager'
import { KiCadRunner } from './kicadRunner'

export interface PipelineIO {
  send: (data: unknown) => void
}

export function createPipeline(io: PipelineIO) {
  const jm = new JobManager(io)
  const kicad = new KiCadRunner(io)

  return {
    async start(prompt: string) {
      io.send({ type: 'stage', name: 'nlp:start' })
      await jm.delay(200)
      const spec = {
        rawPrompt: prompt,
        board: { min_mm: [60, 40], max_mm: [120, 80], layers: 2 },
      }
      io.send({ type: 'stage', name: 'nlp:done', spec })

      io.send({ type: 'stage', name: 'schematic:start' })
      await kicad.runStep('schematic')
      io.send({ type: 'stage', name: 'schematic:done' })

      io.send({ type: 'stage', name: 'placement:start' })
      await kicad.runStep('placement')
      io.send({ type: 'stage', name: 'placement:done' })

      io.send({ type: 'stage', name: 'routing:start' })
      await kicad.runStep('routing')
      io.send({ type: 'stage', name: 'routing:done' })

      io.send({ type: 'stage', name: 'drc:start' })
      await kicad.runStep('drc')
      io.send({ type: 'stage', name: 'drc:done' })

      io.send({ type: 'stage', name: 'export:start' })
      await kicad.runStep('export')
      io.send({ type: 'stage', name: 'export:done', artifacts: ['board.kicad_pcb', 'gerbers.zip'] })
    },
  }
}


