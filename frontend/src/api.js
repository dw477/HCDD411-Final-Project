export async function requestApi(path, options) {
  const response = await fetch(path, options)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error || `Request failed (HTTP ${response.status}).`)
  }
  if (response.status !== 204) {
    return response.json()
  }
}
