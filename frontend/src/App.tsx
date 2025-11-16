import React, { useCallback, useRef, useState } from 'react'
import ChatPanel from './components/ChatPanel'
import PreviewPanel from './components/PreviewPanel'
import StageLog from './components/StageLog'

const WS_URL = (location.protocol === 'https:' ? 'wss://' : 'ws://') + (location.host.replace(/:\d+$/, ':8000'))
const API_URL = (location.protocol === 'https:' ? 'https://' : 'http://') + (location.host.replace(/:\d+$/, ':8000'))

export default function App() {
  const [sessionId, setSessionId] = useState<string>('')
  const [messages, setMessages] = useState<any[]>([])
  const [followUps, setFollowUps] = useState<string[]>([])
  const [artifacts, setArtifacts] = useState<string[]>([])
  const wsRef = useRef<WebSocket | null>(null)
  const [lastPrompt, setLastPrompt] = useState<string>('')
  const reconnectRef = useRef<{ attempts: number }>({ attempts: 0 })

  const openSocket = useCallback((sid: string) => {
    if (wsRef.current) {
      wsRef.current.close()
    }
    const ws = new WebSocket(`${WS_URL}/ws/jobs?sessionId=${encodeURIComponent(sid)}`)
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data)
        setMessages((prev) => [...prev, data])
        if (data.event === 'stage:complete' && Array.isArray(data.artifacts)) {
          setArtifacts(data.artifacts)
        }
        if (Array.isArray(data.followUpQuestions)) {
          setFollowUps(data.followUpQuestions)
        }
      } catch {
        // ignore malformed
      }
    }
    ws.onerror = () => {
      setMessages((prev) => [...prev, { type: 'error', message: 'WebSocket error' }])
    }
    ws.onclose = () => {
      const attempts = reconnectRef.current.attempts + 1
      reconnectRef.current.attempts = attempts
      const delay = Math.min(1000 * Math.pow(2, attempts - 1), 10000)
      setMessages((prev) => [...prev, { type: 'info', message: `Socket closed. Reconnecting in ${delay}ms...` }])
      setTimeout(() => openSocket(sid), delay)
    }
    wsRef.current = ws
  }, [])

  const generate = useCallback(async (prompt: string) => {
    setLastPrompt(prompt)
    const body: any = { prompt }
    if (sessionId) body.sessionId = sessionId
    const res = await fetch(`${API_URL}/api/v1/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const json = await res.json()
    const newSid = json.sessionId as string
    setSessionId(newSid)
    openSocket(newSid)
  }, [API_URL, sessionId, openSocket])

  const regenerateStage = useCallback(async (stage: 'placement' | 'routing') => {
    const hint = `[regenerate:${stage}]`
    return generate(`${lastPrompt} ${hint}`.trim())
  }, [generate, lastPrompt])

  return (
    <div className="layout">
      <div className="sidebar">
        <ChatPanel onSend={generate} followUps={followUps} onQuickReply={generate} />
      </div>
      <div className="content">
        <div style={{ padding: 16, display: 'grid', gap: 16 }}>
          <PreviewPanel sessionId={sessionId} artifacts={artifacts} onRegenerate={regenerateStage} />
          <StageLog messages={messages} />
        </div>
      </div>
    </div>
  )
}


