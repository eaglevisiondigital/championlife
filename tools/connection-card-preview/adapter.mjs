// Netlify replaces this stub with a self-contained test database only on PR 247.
export async function previewGuestIntake() {
  return Response.json({ error: { code: 'unavailable' } }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
