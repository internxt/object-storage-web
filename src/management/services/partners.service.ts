import managementAxios from '../core/management-axios';
import { DeleteConfirmation, deleteConfirmationRequestConfig } from '../../utils/deleteConfirmation';
import { SubAccountsUsageReport } from '../../partners/services/partners.service';
import { toConsoleStatus } from '../../utils/statusLabel';

const API = '/management';

export interface Partner {
  id: string;
  storageProviderId: string;
  name: string | null;
  email: string | null;
  status: 'ACTIVE' | 'DELETED';
  providerCreatedAt: string | null;
  activeStorageTb: number;
  subAccountsCount: number;
  createdAt: string;
  customerId: string | null;
}

export interface PartnersSummary {
  totalPartners: number;
  activeStorageTb: number;
}

export interface PartnersResponse {
  partners: Partner[];
  total: number;
}

export interface PartnerSubAccount {
  id: string;
  storageProviderId: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  email: string | null;
  activeStorageBytes: number;
  deletedStorageBytes: number;
  createdAt: string | null;
  customerId: string | null;
}

async function createPartner(dto: {
  name: string;
  email: string;
  password: string;
  country: string;
  postalCode: string;
}): Promise<void> {
  await managementAxios.post(`${API}/partners`, dto);
}

async function getPartners(params: {
  page?: number;
  perPage?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  includeDeleted?: boolean;
  search?: string;
  wholesalerId?: string;
}): Promise<PartnersResponse> {
  const response = await managementAxios.get(`${API}/partners`, { params });
  const data = response.data;
  const rawItems: PartnerRaw[] = Array.isArray(data) ? data : (data.items ?? []);
  return {
    partners: rawItems.map(mapPartner),
    total: data.total ?? rawItems.length,
  };
}

interface PartnerRaw {
  id: string;
  storageProviderId: string;
  name?: string | null;
  email?: string | null;
  status?: string;
  providerCreatedAt?: string | null;
  activeStorageTb?: number;
  subAccountsCount?: number;
  createdAt?: string;
  customerId?: string | null;
}

function mapPartner(raw: PartnerRaw): Partner {
  return {
    id: raw.id,
    storageProviderId: raw.storageProviderId,
    name: raw.name ?? null,
    email: raw.email ?? null,
    status: raw.status === 'DELETED' ? 'DELETED' : 'ACTIVE',
    providerCreatedAt: raw.providerCreatedAt ?? null,
    activeStorageTb: raw.activeStorageTb ?? 0,
    subAccountsCount: raw.subAccountsCount ?? 0,
    createdAt: raw.createdAt ?? '',
    customerId: raw.customerId ?? null,
  };
}

async function getPartnerById(id: string): Promise<Partner> {
  const response = await managementAxios.get(`${API}/partners/${id}`);
  return mapPartner(response.data);
}

async function deletePartner(id: string, confirmation: DeleteConfirmation): Promise<void> {
  await managementAxios.delete(`${API}/partners/${id}`, deleteConfirmationRequestConfig(confirmation));
}

async function getPartnersSummary(): Promise<PartnersSummary> {
  const response = await managementAxios.get(`${API}/partners/summary`);
  const data = response.data;
  return {
    totalPartners: data.totalPartners ?? 0,
    activeStorageTb: data.activeStorageTb ?? 0,
  };
}

async function getPartnerSubAccounts(
  partnerId: string,
  params: { page?: number; perPage?: number },
): Promise<{ items: PartnerSubAccount[]; total: number }> {
  const response = await managementAxios.get(`${API}/partners/${partnerId}/sub-accounts`, { params });
  return {
    items: response.data.items ?? [],
    total: response.data.total ?? 0,
  };
}

async function getPartnerSubAccountsUsage(
  partnerId: string,
  params: { from: string; to: string },
): Promise<SubAccountsUsageReport> {
  const response = await managementAxios.get<SubAccountsUsageReport>(
    `${API}/partners/${partnerId}/usages/sub-accounts`,
    {
      params,
    },
  );
  const report = response.data;
  return { ...report, items: report.items.map((item) => ({ ...item, status: toConsoleStatus(item.status) })) };
}

export const partnersService = {
  createPartner,
  getPartners,
  getPartnerById,
  deletePartner,
  getPartnersSummary,
  getPartnerSubAccounts,
  getPartnerSubAccountsUsage,
};
