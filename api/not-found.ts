import { json } from "./_lib/http.js";

/** Any /api/... path that doesn't exist lands here (see vercel.json): JSON, never Vercel's error page. */
const notFound = async () => json({ ok: false, error: "Not found" }, 404);
export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const DELETE = notFound;
