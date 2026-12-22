import subAccountAxios from '../core/sub-account-axios';

export interface S3Credentials {
  accessKeyId: string;
  secretAccessKey: string;
  endpoint: string;
  region: string;
  createdAt: string;
}

export interface MemberAccessKey {
  accessKeyId: string;
  secretAccessKey: string;
  createdAt: string;
  primary: boolean;
}

export const subAccountS3CredentialsService = {
  getCredentials: async (entityId: string, memberId: string): Promise<S3Credentials> => {
    const response = await subAccountAxios.get<S3Credentials>(
      `/sub-accounts/${entityId}/members/${memberId}/s3-credentials`,
    );
    return response.data;
  },
  regenerateCredentials: async (entityId: string, memberId: string): Promise<S3Credentials> => {
    const response = await subAccountAxios.post<S3Credentials>(
      `/sub-accounts/${entityId}/members/${memberId}/regenerate-keys`,
    );
    return response.data;
  },
  listAccessKeys: async (entityId: string, memberId: string): Promise<MemberAccessKey[]> => {
    const response = await subAccountAxios.get<MemberAccessKey[]>(
      `/sub-accounts/${entityId}/members/${memberId}/access-keys`,
    );
    return response.data;
  },
  createAccessKey: async (entityId: string, memberId: string): Promise<void> => {
    await subAccountAxios.post(`/sub-accounts/${entityId}/members/${memberId}/access-keys`);
  },
  deleteAccessKey: async (entityId: string, memberId: string, accessKeyId: string): Promise<void> => {
    await subAccountAxios.delete(`/sub-accounts/${entityId}/members/${memberId}/access-keys/${accessKeyId}`);
  },
};
