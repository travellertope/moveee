import { ThemeProvider } from "@/context/ThemeContext";
import HomeHeader from "./HomeHeader";
import GlobalAuthModal from "@/components/GlobalAuthModal";
import "./home-shell.css";

export default function HomeShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <HomeHeader />
      <main className="hs-main">{children}</main>
      <GlobalAuthModal />
    </ThemeProvider>
  );
}
