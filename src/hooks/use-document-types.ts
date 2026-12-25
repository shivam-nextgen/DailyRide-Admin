'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  createDocumentType,
  fetchDocumentTypes,
  updateDocumentType,
  type AdminDocumentType,
  type CreateDocumentTypePayload,
  type DocumentTypesFilter,
  type UpdateDocumentTypePayload,
} from '@/lib/api/document-types';

export const DOCUMENT_TYPES_ROOT_KEY = ['admin', 'document-types'] as const;

export function documentTypesQueryKey(filter: DocumentTypesFilter = {}) {
  return [
    'admin',
    'document-types',
    {
      appliesTo: filter.appliesTo,
      isActive: filter.isActive,
    },
  ] as const;
}

export function useDocumentTypesList(filter: DocumentTypesFilter = {}) {
  return useQuery({
    queryKey: documentTypesQueryKey(filter),
    queryFn: ({ signal }) => fetchDocumentTypes(filter, signal),
  });
}

export function useCreateDocumentType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateDocumentTypePayload) => createDocumentType(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DOCUMENT_TYPES_ROOT_KEY });
    },
  });
}

export interface UpdateDocumentTypeVariables {
  id: string;
  payload: UpdateDocumentTypePayload;
}

interface RollbackSnapshot {
  entries: Array<[QueryKey, AdminDocumentType[] | undefined]>;
}

function applyOptimisticPatch(
  list: AdminDocumentType[] | undefined,
  id: string,
  payload: UpdateDocumentTypePayload,
): AdminDocumentType[] | undefined {
  if (!list) return list;
  return list.map((item) => {
    if (item.id !== id) return item;
    return {
      ...item,
      ...(payload.name !== undefined ? { name: payload.name } : {}),
      ...(payload.is_required !== undefined ? { isRequired: payload.is_required } : {}),
      ...(payload.has_expiry !== undefined ? { hasExpiry: payload.has_expiry } : {}),
      ...(payload.has_number !== undefined ? { hasNumber: payload.has_number } : {}),
      ...(payload.is_active !== undefined ? { isActive: payload.is_active } : {}),
      ...(payload.sort_order !== undefined ? { sortOrder: payload.sort_order } : {}),
    };
  });
}

export function useUpdateDocumentType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: UpdateDocumentTypeVariables) =>
      updateDocumentType(id, payload),
    onMutate: async ({ id, payload }): Promise<RollbackSnapshot> => {
      await queryClient.cancelQueries({ queryKey: DOCUMENT_TYPES_ROOT_KEY });
      const entries = queryClient.getQueriesData<AdminDocumentType[]>({
        queryKey: DOCUMENT_TYPES_ROOT_KEY,
      });

      for (const [key, data] of entries) {
        queryClient.setQueryData<AdminDocumentType[] | undefined>(
          key,
          applyOptimisticPatch(data, id, payload),
        );
      }

      return { entries };
    },
    onError: (_err, _vars, context) => {
      if (!context) return;
      for (const [key, previousData] of context.entries) {
        queryClient.setQueryData(key, previousData);
      }
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: DOCUMENT_TYPES_ROOT_KEY });
    },
  });
}
