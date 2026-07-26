import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { CurrentUser } from "../services/auth";
import {
  getCurrentUser,
  handleAuthRedirect,
  logout,
} from "../services/auth";

export default function DashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<CurrentUser | null>(getCurrentUser());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      try {
        const loggedInUser = await handleAuthRedirect();

        if (!loggedInUser) {
          navigate("/", { replace: true });
          return;
        }

        setUser(loggedInUser);
      } finally {
        setIsLoading(false);
      }
    }

    void loadUser();
  }, [navigate]);

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-6 text-[#123d24]">
        Loading...
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className="min-h-screen bg-white px-6 py-10 text-[#102016]">
      <h1 className="text-3xl font-semibold text-[#123d24]">Welcome {user.name}</h1>

      <p className="mt-6 text-base text-[#4c5f52]">Logged in Email</p>
      <p className="mt-1 text-lg font-medium">{user.email}</p>

      <p className="mt-6 text-base text-[#4c5f52]">Role</p>
      <p className="mt-1 text-lg font-medium">{user.role}</p>

      <button
        className="mt-8 rounded-md bg-[#1f7a3a] px-5 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-[#17632e] focus:outline-none focus:ring-2 focus:ring-[#1f7a3a] focus:ring-offset-2"
        type="button"
        onClick={logout}
      >
        Logout
      </button>
    </main>
  );
}
