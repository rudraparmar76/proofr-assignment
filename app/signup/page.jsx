import { redirect } from "next/navigation";
import AccountForm from "../account-form.jsx";
import { currentAccount } from "../current-account.js";
export const metadata = { title: "Create an account · Introfolio" };
export default async function Signup() {
  if (await currentAccount()) redirect("/board");
  return <AccountForm signup />;
}
