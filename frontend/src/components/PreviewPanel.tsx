import React from 'react'

export default function PreviewPanel(props: { sessionId?: string; artifacts?: string[]; onRegenerate?: (stage: 'placement' | 'routing') => void }) {
  const previews = (props.artifacts || []).filter(a => {
    const al = a.toLowerCase()
    return al.endsWith('.svg') || al.endsWith('.pdf') || al.endsWith('.pdf.txt') || al.endsWith('.step') || al.endsWith('.step.txt')
  })
  return (
    <div style={{ border: '1px solid #263042', borderRadius: 8, padding: 12 }}>
      <div style={{ opacity: 0.8, marginBottom: 8 }}>Preview</div>
      <div>Session: {props.sessionId || '—'}</div>
      <div style={{ marginTop: 8 }}>
        <div style={{ opacity: 0.8, marginBottom: 4 }}>Artifacts</div>
        {previews.length === 0 ? <div style={{ color: '#94a3b8' }}>No artifacts yet</div> : (
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {previews.map((p, i) => <li key={i}><code>{p}</code></li>)}
          </ul>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <button className="btn secondary" aria-label="Regenerate placement" onClick={() => props.onRegenerate?.('placement')}>Regenerate Placement</button>
        <button className="btn secondary" aria-label="Regenerate routing" onClick={() => props.onRegenerate?.('routing')}>Regenerate Routing</button>
      </div>
    </div>
  )
}


