import './globals.css';

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="header">
          <div className="logo">JSSI <span>AEO</span></div>
          <nav className="nav">
            <a href="/">Home</a>
            <a href="/prompts">Prompts</a>
            <a href="/runs">Runs</a>
            <a href="/results">Results</a>
          </nav>
          <div className="badge">US Market · Live</div>
        </header>
        {children}
      </body>
    </html>
  );
}
