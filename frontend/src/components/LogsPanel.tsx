import React from 'react'

export default function LogsPanel(props: { sessionId: string; messages: any[] }) {
  return (
    <div className="logs">
      <div className="toolbar">
        <div>Session: {props.sessionId || '—'}</div>
      </div>
      <div className="logstream">
        {props.messages.map((m, idx) => (
          <div key={idx} className={`log ${m.type || ''}`}>
            <code>{JSON.stringify(m)}</code>
          </div>
        ))}
      </div>
    </div>
  )
}


