import api from './client';

export interface GoogleAuthResponse {
  isNewUser: boolean;
  googleUser?: {
    email: string;
    name: string;
    googleId: string;
    avatarUrl?: string | null;
    credential: string;
  };
  user?: {
    id: string;
    name: string;
    email: string;
    role: 'OWNER' | 'STAFF';
    avatarUrl?: string | null;
  };
  shop?: any;
  accessToken?: string;
}

export const authApi = {
  login: async (credentials: { email: string; password: string }) => {
    const res = await api.post('/auth/login', credentials);
    return res.data.data;
  },
  register: async (data: {
    shopName: string;
    phone: string;
    address?: string;
    ownerName: string;
    email: string;
    password: string;
  }) => {
    const res = await api.post('/auth/register', data);
    return res.data.data;
  },
  googleAuth: async (data: {
    credential: string;
    shopName?: string;
    phone?: string;
    address?: string;
    ownerName?: string;
  }): Promise<GoogleAuthResponse> => {
    const res = await api.post('/auth/google', data);
    return res.data.data;
  },
  updateProfile: async (data: { name: string }) => {
    const res = await api.put('/auth/profile', data);
    return res.data.data;
  },
  getMe: async () => {
    const res = await api.get('/auth/me');
    return res.data.data;
  },
  logout: async () => {
    const res = await api.post('/auth/logout');
    return res.data.data;
  },
};

export const itemsApi = {
  list: async (params?: {
    search?: string;
    page?: number;
    limit?: number;
    lowStockOnly?: boolean;
    onlyActive?: boolean;
  }) => {
    const res = await api.get('/items', { params });
    return res.data.data;
  },
  getByBarcode: async (barcode: string) => {
    const res = await api.get(`/items/barcode/${encodeURIComponent(barcode)}`);
    return res.data.data;
  },
  getById: async (id: string) => {
    const res = await api.get(`/items/${id}`);
    return res.data.data;
  },
  create: async (data: {
    name: string;
    barcode?: string | null;
    unit?: string;
    purchaseRate: number;
    sellingRate: number;
    stockQty?: number;
    reorderLevel?: number;
  }) => {
    const res = await api.post('/items', data);
    return res.data.data;
  },
  update: async (
    id: string,
    data: {
      name?: string;
      barcode?: string | null;
      unit?: string;
      purchaseRate?: number;
      sellingRate?: number;
      reorderLevel?: number;
      isActive?: boolean;
    }
  ) => {
    const res = await api.put(`/items/${id}`, data);
    return res.data.data;
  },
  toggleActive: async (id: string) => {
    const res = await api.patch(`/items/${id}/toggle-active`);
    return res.data.data;
  },
};

export const salesApi = {
  create: async (data: {
    customerId?: string | null;
    paymentType: 'CASH' | 'UPI' | 'CREDIT' | 'PARTIAL';
    amountPaid?: number;
    idempotencyKey?: string;
    items: Array<{ itemId: string; qty: number; sellingRate?: number }>;
  }) => {
    const res = await api.post('/sales', data);
    return res.data.data;
  },
  list: async (params?: {
    page?: number;
    limit?: number;
    startDate?: string;
    endDate?: string;
    customerId?: string;
    paymentType?: string;
  }) => {
    const res = await api.get('/sales', { params });
    return res.data.data;
  },
  getById: async (id: string) => {
    const res = await api.get(`/sales/${id}`);
    return res.data.data;
  },
};

export const stockApi = {
  addStock: async (data: {
    itemId?: string;
    barcode?: string;
    name?: string;
    unit?: string;
    qty: number;
    purchaseRate: number;
    sellingRate?: number;
    supplierName?: string;
    notes?: string;
    reorderLevel?: number;
  }) => {
    const res = await api.post('/stock/purchases', data);
    return res.data.data;
  },
  listPurchases: async (params?: { page?: number; limit?: number; itemId?: string }) => {
    const res = await api.get('/stock/purchases', { params });
    return res.data.data;
  },
  adjustStock: async (data: { itemId: string; newQty: number; reason: string }) => {
    const res = await api.post('/stock/adjustments', data);
    return res.data.data;
  },
  listAdjustments: async (params?: { page?: number; limit?: number; itemId?: string }) => {
    const res = await api.get('/stock/adjustments', { params });
    return res.data.data;
  },
};

export const customersApi = {
  list: async (params?: {
    search?: string;
    page?: number;
    limit?: number;
    hasDuesOnly?: boolean;
    sortBy?: 'balance' | 'oldest_due' | 'name';
  }) => {
    const res = await api.get('/customers', { params });
    return res.data.data;
  },
  create: async (data: { name: string; whatsappNumber: string }) => {
    const res = await api.post('/customers', data);
    return res.data.data;
  },
  update: async (id: string, data: { name?: string; whatsappNumber?: string }) => {
    const res = await api.put(`/customers/${id}`, data);
    return res.data.data;
  },
  getLedger: async (id: string) => {
    const res = await api.get(`/customers/${id}/ledger`);
    return res.data.data;
  },
  recordPayment: async (
    id: string,
    data: { amount: number; method?: string; note?: string; paidAt?: string }
  ) => {
    const res = await api.post(`/customers/${id}/payments`, data);
    return res.data.data;
  },
  getReminder: async (id: string) => {
    const res = await api.get(`/customers/${id}/reminder`);
    return res.data.data;
  },
};

export const dashboardApi = {
  getDailyMetrics: async (date?: string) => {
    const res = await api.get('/dashboard/daily', { params: { date } });
    return res.data.data;
  },
};

export const forecastApi = {
  getItems: async () => {
    const res = await api.get('/forecast/items');
    return res.data.data;
  },
  getWhatToBuy: async () => {
    const res = await api.get('/forecast/what-to-buy');
    return res.data.data;
  },
};

export const reportsApi = {
  getTopSelling: async (params?: { startDate?: string; endDate?: string; limit?: number }) => {
    const res = await api.get('/reports/top-selling', { params });
    return res.data.data;
  },
  getMostPurchased: async (params?: { startDate?: string; endDate?: string; limit?: number }) => {
    const res = await api.get('/reports/most-purchased', { params });
    return res.data.data;
  },
};

export const shopApi = {
  getSettings: async () => {
    const res = await api.get('/shop/settings');
    return res.data.data;
  },
  updateSettings: async (data: any) => {
    const res = await api.put('/shop/settings', data);
    return res.data.data;
  },
};
