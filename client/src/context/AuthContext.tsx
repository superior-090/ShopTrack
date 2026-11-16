import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi, GoogleAuthResponse } from '../api';

interface User {
  id: string;
  name: string;
  email: string;
  role: 'OWNER' | 'STAFF';
  avatarUrl?: string | null;
}

interface Shop {
  id: string;
  name: string;
  phone: string;
  address?: string;
  allow_negative_stock: boolean;
  days_until_next_restock: number;
  safety_buffer_pct: number;
  whatsapp_template?: string;
}

interface AuthContextType {
  user: User | null;
  shop: Shop | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: { email: string; password: string }) => Promise<void>;
  register: (data: any) => Promise<void>;
  googleAuth: (data: {
    credential: string;
    shopName?: string;
    phone?: string;
    address?: string;
    ownerName?: string;
  }) => Promise<GoogleAuthResponse>;
  logout: () => Promise<void>;
  updateShopData: (newShop: Shop) => void;
  updateProfile: (data: { name: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const cached = localStorage.getItem('shoptrack_user');
    return cached ? JSON.parse(cached) : null;
  });

  const [shop, setShop] = useState<Shop | null>(() => {
    const cached = localStorage.getItem('shoptrack_shop');
    return cached ? JSON.parse(cached) : null;
  });

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('shoptrack_access_token');
      if (token) {
        try {
          const data = await authApi.getMe();
          setUser(data.user);
          setShop(data.shop);
          localStorage.setItem('shoptrack_user', JSON.stringify(data.user));
          localStorage.setItem('shoptrack_shop', JSON.stringify(data.shop));
        } catch {
          localStorage.removeItem('shoptrack_access_token');
          localStorage.removeItem('shoptrack_user');
          localStorage.removeItem('shoptrack_shop');
          setUser(null);
          setShop(null);
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  const login = async (credentials: { email: string; password: string }) => {
    const data = await authApi.login(credentials);
    localStorage.setItem('shoptrack_access_token', data.accessToken);
    localStorage.setItem('shoptrack_user', JSON.stringify(data.user));
    localStorage.setItem('shoptrack_shop', JSON.stringify(data.shop));
    setUser(data.user);
    setShop(data.shop);
  };

  const register = async (formData: any) => {
    const data = await authApi.register(formData);
    localStorage.setItem('shoptrack_access_token', data.accessToken);
    localStorage.setItem('shoptrack_user', JSON.stringify(data.user));
    localStorage.setItem('shoptrack_shop', JSON.stringify(data.shop));
    setUser(data.user);
    setShop(data.shop);
  };

  const googleAuth = async (googleData: {
    credential: string;
    shopName?: string;
    phone?: string;
    address?: string;
    ownerName?: string;
  }): Promise<GoogleAuthResponse> => {
    const data = await authApi.googleAuth(googleData);
    if (!data.isNewUser && data.user && data.accessToken) {
      localStorage.setItem('shoptrack_access_token', data.accessToken);
      localStorage.setItem('shoptrack_user', JSON.stringify(data.user));
      localStorage.setItem('shoptrack_shop', JSON.stringify(data.shop));
      setUser(data.user);
      setShop(data.shop);
    }
    return data;
  };

  const updateProfile = async (data: { name: string }) => {
    const res = await authApi.updateProfile(data);
    setUser(res.user);
    localStorage.setItem('shoptrack_user', JSON.stringify(res.user));
    if (res.shop) {
      setShop(res.shop);
      localStorage.setItem('shoptrack_shop', JSON.stringify(res.shop));
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      localStorage.removeItem('shoptrack_access_token');
      localStorage.removeItem('shoptrack_user');
      localStorage.removeItem('shoptrack_shop');
      setUser(null);
      setShop(null);
      window.location.href = '/login';
    }
  };

  const updateShopData = (newShop: Shop) => {
    setShop(newShop);
    localStorage.setItem('shoptrack_shop', JSON.stringify(newShop));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        shop,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        googleAuth,
        logout,
        updateShopData,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
