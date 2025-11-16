import React, { useState } from 'react'

export default function ChatPanel(props: { onSend: (text: string) => void; followUps?: string[]; onQuickReply?: (text: string) => void }) {
  const [text, setText] = useState('')
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <textarea
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Describe your IoT board..."
      />
      <button onClick={() => props.onSend(text)} disabled={!text.trim()}>Generate</button>
      {props.followUps && props.followUps.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {props.followUps.map((q, i) => (
            <button key={i} onClick={() => (props.onQuickReply ? props.onQuickReply(q) : props.onSend(q))} style={{ padding: '6px 10px', borderRadius: 9999, border: '1px solid #3b3eff', background: 'transparent', color: '#e7eef5', cursor: 'pointer' }}>{q}</button>
          ))}
        </div>
      )}
    </div>
  )
}


