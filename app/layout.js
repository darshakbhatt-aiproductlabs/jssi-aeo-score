export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#f9f9f9' }}>
        <nav style={{ background: '#1a365d', color: 'white', padding: '12px 24px', display: 'flex', gap: 20 }}>
          <a href="/" style={{ color: 'white', textDecoration: 'none', fontWeight: 'bold' }}>JSSI AEO</a>
          <a href="/prompts" style={{ color: 'white', textDecoration: 'none' }}>Prompts</a>
          <a href="/runs" style={{ color: 'white', textDecoration: 'none' }}>Runs</a>
          <a href="/results" style={{ color: 'white', textDecoration: 'none' }}>Results</a>
        </nav>
        {children}
      </body>
    </html>
  );
}