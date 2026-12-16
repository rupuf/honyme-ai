"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AccessState, PublicSettings, UserPublic } from "@/types/honyme";

interface AuthContextValue {
  user: UserPublic | null;
  access: AccessState | null;
  publicSettings: PublicSettings;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const DEFAULT_PUBLIC: PublicSettings = {
  siteName: "Honyme AI",
  dailyFreeLimit: 3,
  maxDurationSec: 50,
  proPriceInr: 299,
  pixabayConfigured: false,
  coverrConfigured: false,
  aiConfigured: false,
  razorpayConfigured: false,
  razorpayEnabled: true,
  razorpayMode: "test",
  supportEmail: "support@honyme.ai",
  supportPhone: "",
  instagramUrl: "https://www.instagram.com/honyme.online?evlk=MW1oNnR0Mm00MXpzZA%3D%3D&utm_source=qr",
  upiId: "",
  qrImageData: "",
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  access: null,
  publicSettings: DEFAULT_PUBLIC,
  loading: true,
  refreshAuth: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserPublic | null>(null);
  const [access, setAccess] = useState<AccessState | null>(null);
  const [publicSettings, setPublicSettings] = useState<PublicSettings>(DEFAULT_PUBLIC);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        setAccess(data.access || null);
        if (data.publicSettings) setPublicSettings(data.publicSettings);
      }
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setAccess(null);
    await refreshAuth();
  };

  return (
    <AuthContext.Provider value={{ user, access, publicSettings, loading, refreshAuth, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
