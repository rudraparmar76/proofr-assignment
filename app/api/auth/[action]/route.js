import { cookies } from "next/headers";
import {
  AccountError,
  authenticate,
  cookieName,
  lifetime,
  logout,
} from "../../../../src/server/accounts.js";
import { allowedRequest } from "../../../../src/server/local-request.js";

const reply = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(request, { params }) {
  if (!allowedRequest(request))
    return reply({ error: "Open Introfolio on localhost to continue." }, 403);
  const { action } = await params;
  const jar = await cookies();
  try {
    if (action === "logout") {
      await logout(jar.get(cookieName)?.value);
      jar.delete(cookieName);
    } else if (action === "signup" || action === "login") {
      const token = await authenticate(action, await request.json());
      jar.set(cookieName, token, {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        maxAge: lifetime,
      });
    } else return reply({ error: "Unknown account action." }, 404);
    return reply({ ok: true });
  } catch (error) {
    if (error instanceof AccountError)
      return reply({ error: error.message }, error.status);
    if (error instanceof SyntaxError)
      return reply({ error: "Invalid request." }, 400);
    return reply(
      { error: "Could not update the local account. Try again." },
      500,
    );
  }
}
