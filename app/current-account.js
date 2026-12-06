import { cookies } from "next/headers";
import { cookieName, sessionAccount } from "../src/server/accounts.js";

export async function currentAccount() {
  return await sessionAccount((await cookies()).get(cookieName)?.value);
}
