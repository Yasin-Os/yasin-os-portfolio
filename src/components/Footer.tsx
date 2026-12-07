import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="mt-6 mb-6 px-4">
      <p className="text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} Yasin Adnan. Crafted with care.
      </p>
      <nav
        aria-label="Hub links"
        className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground"
      >
        <Link to="/work" className="hover:text-foreground transition-colors">
          Flagship Apps
        </Link>
        <Link to="/methods" className="hover:text-foreground transition-colors">
          Methods
        </Link>
        <a href="/rss.xml" className="hover:text-foreground transition-colors">
          RSS
        </a>
        <a
          href="https://ইয়াসিন.পাতা.বাংলা/"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-foreground transition-colors"
        >
          MyCloud (ইয়াসিন.পাতা.বাংলা)
        </a>
      </nav>
    </footer>
  );
}
