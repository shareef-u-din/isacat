import "server-only";

import {
  commerceRecordsSchema,
  type CommerceKind,
  type CommerceMutation,
} from "@/features/commerce/commerce-schema";
import { mockCommerceApi } from "@/services/mocks/mock-commerce-api";

export const commerceRepository = {
  findAll() {
    return commerceRecordsSchema.parse(mockCommerceApi.list());
  },
  save(mutation: CommerceMutation, id?: string) {
    mockCommerceApi.save(mutation, id);
    return this.findAll();
  },
  delete(kind: CommerceKind, id: string) {
    mockCommerceApi.delete(kind, id);
    return this.findAll();
  },
};
