export function logInfo(message: string, meta?: Record<string, unknown>) {
  // Basic console logger; replace with pino/winston later if needed
  // eslint-disable-next-line no-console
  console.log(`[INFO] ${message}`, meta ?? '')
}

export function logError(message: string, meta?: Record<string, unknown>) {
  // eslint-disable-next-line no-console
  console.error(`[ERROR] ${message}`, meta ?? '')
}


