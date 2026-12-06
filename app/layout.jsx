import "./tokens.css";
import "./style.css";
import "./introfolio.css";

export const metadata = {
  title: "Introfolio · Founder outreach for students",
  description:
    "Find founders working on problems you have tackled. Match an existing résumé project to a team and track your outreach.",
};

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
