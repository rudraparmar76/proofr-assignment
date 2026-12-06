import { currentAccount } from "./current-account.js";
import LandingClient from "./landing-client.jsx";

export default async function Home() {
  const account = await currentAccount();
  return <LandingClient signedIn={Boolean(account)} />;
}
