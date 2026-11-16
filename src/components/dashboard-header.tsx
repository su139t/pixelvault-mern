import { LogOut, Moon, Search, Sun } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import PixelVaultLogo from "@/components/brand/pixelvault-logo";

export default function DashboardHeader({ displayName, search, onSearchChange, onSearch, theme, onToggleTheme, onLogout }: {
  displayName: string;
  search: string;
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  return <header className="topbar">
    <PixelVaultLogo variant="icon" size="sm" className="topbar-mobile-brand" />
    <form className="search-form top-search" role="search" onSubmit={(event) => { event.preventDefault(); onSearch(); }}>
      <Search className="search-icon" aria-hidden="true" size={18} />
      <input aria-label="Search photos" value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="Search your photos" />
    </form>
    <div className="top-actions">
      <Tooltip>
        <TooltipTrigger asChild><button className="icon-button theme-toggle" type="button" onClick={onToggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}>
          {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
        </button></TooltipTrigger>
        <TooltipContent>Switch to {theme === "light" ? "dark" : "light"} theme</TooltipContent>
      </Tooltip>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="user-chip account-menu-trigger" aria-label={`Account menu for ${displayName}`}>
            <span className="avatar">{displayName.slice(0, 1).toUpperCase()}</span><span className="user-name">{displayName}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="account-dropdown">
          <DropdownMenuLabel>{displayName}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onToggleTheme}>{theme === "light" ? <Moon size={15} /> : <Sun size={15} />}{theme === "light" ? "Dark theme" : "Light theme"}</DropdownMenuItem>
          <DropdownMenuItem onSelect={onLogout}><LogOut size={15} />Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </header>;
}
