import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser, loginWithGoogle } from "../services/auth";

export default function LoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");

  useEffect(() => {
    if (getCurrentUser()) {
      navigate("/dashboard", { replace: true });
    }
  }, [navigate]);

  async function handleGoogleLogin() {
    try {
      setError("");
      await loginWithGoogle();
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Could not start login. Please try again.",
      );
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8faf7] px-6">
      <section className="w-full max-w-md text-center">
        <div className="text-6xl" aria-hidden="true">
          🌴
        </div>

        <h1 className="mt-6 text-4xl font-semibold text-[#123d24]">AgriPilot</h1>

        <p className="mt-2 text-lg font-medium text-[#2f6b43]">
          Smart Farm Management Platform
        </p>

        <p className="mt-6 text-base leading-7 text-[#4c5f52]">
          Manage your farms, workers, harvests and analytics from one place.
        </p>

        <button
          className="mt-8 w-full rounded-md bg-[#1f7a3a] px-5 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-[#17632e] focus:outline-none focus:ring-2 focus:ring-[#1f7a3a] focus:ring-offset-2"
          type="button"
          onClick={handleGoogleLogin}
        >
          Continue with Google
        </button>

        {error && <p className="mt-4 text-sm text-red-700">{error}</p>}

        <footer className="mt-12 text-sm text-[#6a7b70]">© 2026 AgriPilot</footer>
      </section>
    </main>
  );
}
