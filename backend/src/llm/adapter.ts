export interface DesignSpec {
  boardType?: string
  components?: string[]
  microcontroller?: string
  power?: { input?: string; voltage?: string }
  display?: { sizeInches?: number; type?: string }
  board?: { min_mm?: [number, number]; max_mm?: [number, number]; layers?: number }
  followUpQuestions?: string[]
  raw?: string
  // Candidate suggestions when ambiguity exists (prioritized, most likely first)
  microcontrollerCandidates?: string[]
  componentCandidates?: string[]
  displayTypeCandidates?: string[]
  powerInputCandidates?: string[]
  voltageCandidates?: string[]
}

export interface LLMAdapter {
  /**
   * Parse an entire chat transcript or free-text prompt into a structured DesignSpec.
   * Implementations should be deterministic and side-effect free.
   */
  parseIntent(chatTranscript: string): Promise<DesignSpec>
}

/**
 * Integration notes:
 * - Provide an implementation using a local lightweight model (e.g., llama.cpp, ollama, or on-device transformer).
 * - Keep the adapter pure and pluggable; avoid hard-coding transport concerns.
 * - Prefer schema-first extraction with clear defaults and short follow-up questions when data is missing.
 */


