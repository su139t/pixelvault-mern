import { apiFetch, apiUrl } from "@/services/api.js";
"use client";
import { useEffect, useState } from "react";
import { ArrowRight, LockKeyhole, QrCode } from "lucide-react";
import QRCode from "qrcode";
export default function LoginForm({ onSignedIn }) {
    const [phone, setPhone] = useState("");
    const [challenge, setChallenge] = useState(null);
    const [value, setValue] = useState("");
    const [qrImage, setQrImage] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    useEffect(() => {
        if (!challenge || challenge.phase === "code" || challenge.phase === "password" || challenge.phase === "complete" || challenge.phase === "error")
            return;
        const activeChallenge = challenge;
        let cancelled = false;
        let timer;
        async function poll() {
            try {
                const response = await apiFetch(`/api/auth/verify?id=${encodeURIComponent(activeChallenge.id)}`);
                const next = await response.json();
                if (!response.ok)
                    throw new Error(next.error || "Login attempt expired.");
                if (cancelled)
                    return;
                setError("");
                setChallenge(next);
                if (next.phase === "complete") {
                    try {
                        const signedIn = await onSignedIn();
                        if (!signedIn)
                            setError("Telegram accepted the login, but PixelVault did not receive a session cookie. Restart the server and try again.");
                    }
                    catch (error) {
                        setError(error instanceof Error ? error.message : "Could not open your PixelVault library.");
                    }
                }
                if (next.phase === "error")
                    setError(next.message);
            }
            catch (pollError) {
                if (!cancelled)
                    setError(pollError instanceof Error ? pollError.message : "Could not check login status.");
            }
            if (!cancelled && (activeChallenge.phase === "starting" || activeChallenge.phase === "qr"))
                timer = window.setTimeout(poll, 1200);
        }
        timer = window.setTimeout(poll, 1200);
        return () => {
            cancelled = true;
            if (timer !== undefined)
                window.clearTimeout(timer);
        };
    }, [challenge, onSignedIn]);
    useEffect(() => {
        let cancelled = false;
        if (!challenge?.qrUrl) {
            setQrImage("");
            return;
        }
        void QRCode.toDataURL(challenge.qrUrl, { width: 240, margin: 2, errorCorrectionLevel: "M" })
            .then((dataUrl) => { if (!cancelled)
            setQrImage(dataUrl); })
            .catch(() => { if (!cancelled)
            setError("Could not render the Telegram QR code. Try phone login instead."); });
        return () => { cancelled = true; };
    }, [challenge?.qrUrl]);
    async function begin(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            const response = await apiFetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not start Telegram login.");
            setChallenge(result);
        }
        catch (loginError) {
            setError(loginError instanceof Error ? loginError.message : "Could not start Telegram login.");
        }
        finally {
            setBusy(false);
        }
    }
    async function beginQrLogin() {
        setBusy(true);
        setError("");
        try {
            const response = await apiFetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ mode: "qr" }),
            });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not start Telegram QR login.");
            setChallenge(result);
        }
        catch (loginError) {
            setError(loginError instanceof Error ? loginError.message : "Could not start Telegram QR login.");
        }
        finally {
            setBusy(false);
        }
    }
    async function submitValue(event) {
        event.preventDefault();
        if (!challenge)
            return;
        setBusy(true);
        setError("");
        try {
            const response = await apiFetch("/api/auth/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ challengeId: challenge.id, value }) });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error || "Could not verify the value.");
            setError("");
            setValue("");
            setChallenge(result);
            if (result.phase === "complete") {
                const signedIn = await onSignedIn();
                if (!signedIn)
                    setError("Telegram accepted the login, but PixelVault did not receive a session cookie. Restart the server and try again.");
            }
        }
        catch (verifyError) {
            setError(verifyError instanceof Error ? verifyError.message : "Could not verify the value.");
        }
        finally {
            setBusy(false);
        }
    }
    function startOver() {
        if (challenge)
            void apiFetch(`/api/auth/verify?id=${encodeURIComponent(challenge.id)}`, { method: "DELETE" });
        setChallenge(null);
        setValue("");
        setQrImage("");
        setError("");
    }
    return (<section className="login-card">
      <div className="login-card-top"><div className="eyebrow">WELCOME BACK</div><span className="login-lock" aria-hidden="true"><LockKeyhole size={15}/></span></div>
      <h2>Sign in to your<br />little corner.</h2>
      <p className="muted login-intro">Use your Telegram account to open your personal library.</p>
      {!challenge && <form onSubmit={begin} className="form-stack">
        <label htmlFor="phone">Telegram phone number</label>
        <input id="phone" type="tel" autoComplete="tel" placeholder="+1 555 123 4567" value={phone} onChange={(event) => setPhone(event.target.value)} required/>
        <button className="button primary full" disabled={busy}>{busy ? "Connecting…" : <>Continue with Telegram <ArrowRight size={15}/></>}</button>
      </form>}
      {!challenge && <button className="button secondary full qr-start" type="button" onClick={() => void beginQrLogin()} disabled={busy}><QrCode size={16}/>{busy ? "Connecting…" : "Sign in with QR code"}</button>}
      {challenge && challenge.phase !== "error" && challenge.phase !== "complete" && <form onSubmit={submitValue} className="form-stack">
        <div className="status-box"><span className="pulse"/>{challenge.message}</div>
        {(challenge.phase === "code" || challenge.phase === "password") && <>
          <label htmlFor="verification">{challenge.phase === "code" ? "Telegram login code" : "2-step verification password"}</label>
          <input id="verification" type={challenge.phase === "password" ? "password" : "text"} autoComplete={challenge.phase === "password" ? "current-password" : "one-time-code"} value={value} onChange={(event) => setValue(event.target.value)} required autoFocus/>
          <button className="button primary full" disabled={busy}>{busy ? "Checking…" : "Verify"}</button>
        </>}
      </form>}
      {challenge?.phase === "qr" && challenge.qrUrl && <div className="qr-login-box">
        {qrImage ? <img className="telegram-qr" src={qrImage} alt="Telegram QR login code"/> : <div className="qr-placeholder">Preparing QR code…</div>}
        <p>Open Telegram on your phone, then go to <strong>Settings → Devices → Link Desktop Device</strong> and scan this code.</p>
      </div>}
      {challenge?.phase === "complete" && <div className="status-box success">Signed in. Loading your library…</div>}
      {error && <div className="error-box" role="alert">{error}</div>}
      {challenge?.mode === "qr" && challenge.phase !== "complete" && challenge.phase !== "error" && <button className="button secondary full" onClick={startOver}>Cancel QR sign-in</button>}
      {challenge && (challenge.phase === "error" || error) && <button className="button secondary full" onClick={startOver}>Start again</button>}
      <p className="fine-print"><LockKeyhole className="fine-lock" size={13} aria-hidden="true"/> Your Telegram credentials are securely handled and never saved by PixelVault.</p>
    </section>);
}
