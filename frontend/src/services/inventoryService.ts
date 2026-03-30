import apiClient from './apiClient';
import { Blade, BladeCatalog, Racket, Bit } from '../types';

interface ListResponse<T> {
  success: boolean;
  data: T[];
  count: number;
}

// --- BladeCatalog ---
export const bladeCatalogService = {
  async getAll(): Promise<BladeCatalog[]> {
    try {
      const { data } = await apiClient.get<ListResponse<BladeCatalog>>('/catalog/blades');
      return data.data ?? [];
    } catch {
      return [];
    }
  },
};

// --- Blades ---
export const bladeService = {
  async create(bladeCatalogId: string): Promise<Blade> {
    const { data } = await apiClient.post<Blade>('/blades', { bladeCatalogId });
    return data;
  },

  async getMy(): Promise<Blade[]> {
    try {
      const { data } = await apiClient.get<ListResponse<Blade>>('/blades/my');
      return data.data ?? [];
    } catch {
      return [];
    }
  },

  async getById(id: string): Promise<Blade> {
    const { data } = await apiClient.get<Blade>(`/blades/${id}`);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/blades/${id}`);
  },
};

// --- Rackets ---
export const racketService = {
  async create(payload: Omit<Racket, 'id' | 'userId' | 'createdAt'>): Promise<Racket> {
    const { data } = await apiClient.post<Racket>('/rackets', payload);
    return data;
  },

  async getMy(): Promise<Racket[]> {
    try {
      const { data } = await apiClient.get<ListResponse<Racket>>('/rackets/my');
      return data.data ?? [];
    } catch {
      return [];
    }
  },

  async getById(id: string): Promise<Racket> {
    const { data } = await apiClient.get<Racket>(`/rackets/${id}`);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/rackets/${id}`);
  },
};

// --- Bits / Tips ---
export const bitService = {
  async create(payload: Omit<Bit, 'id' | 'userId' | 'createdAt'>): Promise<Bit> {
    const { data } = await apiClient.post<Bit>('/tips', payload);
    return data;
  },

  async getMy(): Promise<Bit[]> {
    try {
      const { data } = await apiClient.get<ListResponse<Bit>>('/tips/my');
      return data.data ?? [];
    } catch {
      return [];
    }
  },
};
