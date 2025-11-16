import { WebSocketServer } from 'ws'
import http from 'http'

export type SessionId = string

export class WsManager {
  private sessions = new Map<SessionId, Set<WebSocket>>()

  constructor(server: http.Server, opts?: { path?: string }) {
    const wss = new WebSocketServer({ server, path: opts?.path ?? '/ws' })
    // deno-lint-ignore no-explicit-any
    ;(wss as any).on('connection', (socket: any, req: any) => {
      const url = new URL(req.url, `http://${req.headers.host}`)
      const sessionId = (url.searchParams.get('sessionId') as string) || 'default'
      let set = this.sessions.get(sessionId)
      if (!set) {
        set = new Set()
        this.sessions.set(sessionId, set)
      }
      set.add(socket)
      socket.on('close', () => {
        set?.delete(socket)
      })
    })
  }

  sendToSession(sessionId: SessionId, data: unknown) {
    const sockets = this.sessions.get(sessionId)
    if (!sockets) return
    const text = JSON.stringify(data)
    // deno-lint-ignore no-explicit-any
    sockets.forEach((s: any) => {
      try { s.send(text) } catch { /* ignore */ }
    })
  }
}


