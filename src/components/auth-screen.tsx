import LoginForm from "@/components/login-form";
import PixelVaultLogo from "@/components/brand/pixelvault-logo";

export default function AuthScreen({ onSignedIn }: { onSignedIn: () => void }) {
  return <main className="auth-screen">
    <header className="auth-header">
      <PixelVaultLogo variant="full-tagline" size="md" theme="auto" />
      <span className="auth-header-note">YOUR PRIVATE IMAGE LIBRARY</span>
    </header>
    <div className="auth-layout">
      <section className="auth-story">
        <div className="auth-kicker"><span className="auth-kicker-dot" /> A LITTLE MORE ROOM TO REMEMBER</div>
        <h1>Your images,<br /><span>right where they belong.</span></h1>
        <p>One quiet place for the photos, references, and little moments you want to keep close.</p>
        <div className="auth-art" aria-hidden="true">
          <div className="art-orbit art-orbit-one" />
          <div className="art-orbit art-orbit-two" />
          <div className="art-sun" />
          <div className="art-landscape art-landscape-back" />
          <div className="art-landscape art-landscape-front" />
          <div className="art-caption"><span>YOUR COLLECTION</span><strong>Made for what matters.</strong></div>
        </div>
        <div className="auth-points"><span><i>01</i> Private by design</span><span><i>02</i> Organized your way</span></div>
      </section>
      <LoginForm onSignedIn={onSignedIn} />
    </div>
    <footer className="auth-footer"><PixelVaultLogo variant="full" size="sm" theme="auto" /><span>Your images stay yours.</span></footer>
  </main>;
}
