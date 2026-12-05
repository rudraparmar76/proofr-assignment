import './style.css';
export const metadata = { title: 'Application board · Proofr', description: 'Track internship applications and founder outreach.' };
export default function Layout({children}) {
  return <html lang="en"><body>{children}</body></html>;
}
