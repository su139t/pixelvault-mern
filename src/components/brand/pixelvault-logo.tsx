import type { HTMLAttributes } from "react";

type LogoVariant = "icon" | "full" | "full-tagline";
type LogoSize = "sm" | "md" | "lg";
type LogoTheme = "light" | "dark" | "auto";

type PixelVaultLogoProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  variant?: LogoVariant;
  size?: LogoSize;
  theme?: LogoTheme;
};

export default function PixelVaultLogo({
  variant = "full",
  size = "md",
  theme = "auto",
  className = "",
  ...props
}: PixelVaultLogoProps) {
  const label = variant === "full-tagline"
    ? "PixelVault. Unlimited cloud storage for your images"
    : "PixelVault";

  return (
    <span
      {...props}
      className={`pv-logo pv-logo--${variant} pv-logo--${size} pv-logo--${theme}${className ? ` ${className}` : ""}`}
      role="img"
      aria-label={label}
    >
      <img className="pv-logo-icon" src="/brand/pixelvault-icon.svg" alt="" width="120" height="120" />
      {variant !== "icon" && <span className="pv-logo-type">
        <span className="pv-logo-wordmark"><span>Pixel</span><span className="pv-logo-vault">Vault</span></span>
        {variant === "full-tagline" && <span className="pv-logo-tagline">Unlimited cloud storage for your images</span>}
      </span>}
    </span>
  );
}
