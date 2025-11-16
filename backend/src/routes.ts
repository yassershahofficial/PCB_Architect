import { Express, Request, Response } from 'express'

export function registerRoutes(app: Express) {
  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' })
  })
}


