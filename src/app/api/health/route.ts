/** Says the server is up. It leaves the database alone, so checks do not keep it awake. */
export const GET = () => Response.json({ ok: true });
