import React, { useState } from 'react'

export default function ChatSidebar(props: { onGenerate: (prompt: string) => void }) {
  const [prompt, setPrompt] = useState<string>('')

  return (
    <div className="chat">
      <h2>IoT‑PCB‑Gen</h2>
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Describe your IoT board (MCU, sensors, drivers, display, size hints)..."
        rows={10}
      />
      <button onClick={() => props.onGenerate(prompt)} disabled={!prompt.trim()}>
        Generate
      </button>
      <div className="help">
        Tip: e.g. “ESP32 + DHT22 + 0.96” OLED; motor driver; 5V USB‑C; roughly 70×50mm.”
      </div>
    </div>
  )
}


