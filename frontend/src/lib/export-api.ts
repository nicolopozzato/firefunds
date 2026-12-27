import { api } from '@/lib/api'

/** Saves a file the server makes through the browser: the request carries the login, so no plain link. */
async function save(path: string, fallbackName: string): Promise<void> {
  const response = await api.get<Blob>(path, { responseType: 'blob' })
  const disposition = String(response.headers['content-disposition'] ?? '')
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

export const exportApi = {
  /** Everything of the user's, as JSON. */
  everything: () => save('/api/export/json', 'firefunds.json'),
}
