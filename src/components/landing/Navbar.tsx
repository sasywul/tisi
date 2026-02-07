import { useState, useEffect } from "react";
import { Menu, X, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? "glass-card shadow-lg" : "bg-transparent"
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
        <a href="/" className="font-display font-extrabold text-xl">
          <span className="gradient-text">TISI</span>{" "}
          <span className="text-foreground">FEST</span>
        </a>

        <div className="hidden md:flex items-center gap-6">
          <a href="#tickets" className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-300">
            Tiket
          </a>
          <a href="#sponsors" className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-300">
            Sponsor
          </a>
          <a href="#faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors duration-300">
            FAQ
          </a>

          {user ? (
            <Button
              size="sm"
              className="gradient-bg text-primary-foreground font-display font-bold rounded-full px-6 hover:shadow-lg hover:shadow-primary/25 transition-all duration-300"
              onClick={() => navigate("/dashboard")}
            >
              <User className="w-4 h-4 mr-2" />
              Dashboard
            </Button>
          ) : (
            <Button
              size="sm"
              className="gradient-bg text-primary-foreground font-display font-bold rounded-full px-6 hover:shadow-lg hover:shadow-primary/25 transition-all duration-300"
              onClick={() => navigate("/auth")}
            >
              <User className="w-4 h-4 mr-2" />
              Masuk
            </Button>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          className="md:hidden text-foreground"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-label="Toggle menu"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden glass-card border-t border-border px-4 py-6 space-y-4">
          <a href="#tickets" className="block text-sm text-muted-foreground hover:text-foreground transition-colors" onClick={() => setIsMobileMenuOpen(false)}>
            Tiket
          </a>
          <a href="#sponsors" className="block text-sm text-muted-foreground hover:text-foreground transition-colors" onClick={() => setIsMobileMenuOpen(false)}>
            Sponsor
          </a>
          <a href="#faq" className="block text-sm text-muted-foreground hover:text-foreground transition-colors" onClick={() => setIsMobileMenuOpen(false)}>
            FAQ
          </a>
          {user ? (
            <Button
              size="sm"
              className="w-full gradient-bg text-primary-foreground font-display font-bold rounded-full"
              onClick={() => { navigate("/dashboard"); setIsMobileMenuOpen(false); }}
            >
              <User className="w-4 h-4 mr-2" />
              Dashboard
            </Button>
          ) : (
            <Button
              size="sm"
              className="w-full gradient-bg text-primary-foreground font-display font-bold rounded-full"
              onClick={() => { navigate("/auth"); setIsMobileMenuOpen(false); }}
            >
              <User className="w-4 h-4 mr-2" />
              Masuk
            </Button>
          )}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
