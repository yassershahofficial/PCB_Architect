import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ChatPanel from './ChatPanel'

describe('ChatPanel', () => {
  it('renders and sends prompt', () => {
    const calls: string[] = []
    render(<ChatPanel onSend={(t) => calls.push(t)} />)
    const textarea = screen.getByLabelText(/Chat input/i) as HTMLTextAreaElement
    fireEvent.change(textarea, { target: { value: 'ESP32 with OLED' } })
    fireEvent.click(screen.getByRole('button', { name: /Generate design/i }))
    expect(calls[0]).toBe('ESP32 with OLED')
  })
})


