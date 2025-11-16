import React from 'react'

export default function StageLog(props: { messages: any[] }) {
  return (
    <div style={{ border: '1px solid #263042', borderRadius: 8, padding: 12, height: 300, overflow: 'auto' }}>
      {props.messages.map((m, idx) => {
        const ts = m.timestamp ? new Date(m.timestamp).toLocaleTimeString() : ''
        const line = m.event ? `${m.event} ${m.stage ? '(' + m.stage + ')' : ''} ${m.percent !== undefined ? m.percent + '%' : ''} ${m.message || ''}` : m.type ? `${m.type}: ${m.message || m.log || ''}` : JSON.stringify(m)
        return (
          <div key={idx} style={{ fontFamily: 'monospace', fontSize: 12 }}>
            <span style={{ opacity: 0.6, marginRight: 8 }}>{ts}</span>
            <span>{line}</span>
          </div>
        )
      })}
    </div>
  )
}


