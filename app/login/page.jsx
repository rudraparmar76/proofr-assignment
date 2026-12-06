import { redirect } from "next/navigation";
import AccountForm from "../account-form.jsx";
import { currentAccount } from "../current-account.js";
export const metadata = { title: "Log in · Introfolio" };
export default async function Login() {
  if (await currentAccount()) redirect("/board");
  return <AccountForm />;
}
