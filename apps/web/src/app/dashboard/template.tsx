/** Re-mounts on every navigation within this section, so each page fades up once (200 ms, reduced-motion aware). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
