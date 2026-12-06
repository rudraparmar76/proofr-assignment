import { redirect } from "next/navigation";
import { currentAccount } from "../current-account.js";
import Board from "../board-client.jsx";
export const metadata = { title: "Application board · Introfolio" };
export default async function BoardPage() {
  const account = await currentAccount();
  if (!account) redirect("/login");
  return <Board accountId={account.id} />;
}
