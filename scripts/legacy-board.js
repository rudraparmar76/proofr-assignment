import { accountDirectory } from "../src/server/accounts.js";
const [action, email] = process.argv.slice(2);
if (!["attach", "detach"].includes(action) || !email)
  throw new Error(
    "Usage: node scripts/legacy-board.js attach|detach ACCOUNT_EMAIL",
  );
accountDirectory(email, action === "attach");
console.log(
  action === "attach"
    ? "Account now opens the original local board."
    : "Account now opens its own board.",
);
