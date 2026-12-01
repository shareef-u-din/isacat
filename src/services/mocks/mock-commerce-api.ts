import "server-only";

import { randomUUID } from "node:crypto";
import fixtures from "@/mock-data/commerce.json";
import {
  commerceRecordsSchema,
  packSchema,
  priceCardSchema,
  unavailabilitySchema,
  promotionSchema,
  type CommerceKind,
  type CommerceMutation,
} from "@/features/commerce/commerce-schema";

const records = commerceRecordsSchema.parse(fixtures);

export const mockCommerceApi = {
  list(): unknown {
    return structuredClone(records);
  },

  save(mutation: CommerceMutation, id?: string): void {
    const metadata = {
      id: id ?? randomUUID(),
      updatedAt: new Date().toISOString(),
    };
    switch (mutation.kind) {
      case "pack": {
        const record = packSchema.parse({ ...mutation.input, ...metadata });
        records.packs = records.packs.filter((record) => record.id !== id);
        records.packs.push(record);
        break;
      }
      case "price-card": {
        const record = priceCardSchema.parse({
          ...mutation.input,
          ...metadata,
        });
        records.priceCards = records.priceCards.filter(
          (record) => record.id !== id,
        );
        records.priceCards.push(record);
        break;
      }
      case "unavailability": {
        const record = unavailabilitySchema.parse({
          ...mutation.input,
          ...metadata,
        });
        records.unavailability = records.unavailability.filter(
          (record) => record.id !== id,
        );
        records.unavailability.push(record);
        break;
      }
      case "promotion": {
        const record = promotionSchema.parse({
          ...mutation.input,
          ...metadata,
        });
        records.promotions = [
          ...records.promotions.filter((entry) => entry.id !== id),
          record,
        ];
        break;
      }
    }
  },

  delete(kind: CommerceKind, id: string): void {
    switch (kind) {
      case "pack":
        records.packs = records.packs.filter((record) => record.id !== id);
        break;
      case "price-card":
        records.priceCards = records.priceCards.filter(
          (record) => record.id !== id,
        );
        break;
      case "unavailability":
        records.unavailability = records.unavailability.filter(
          (record) => record.id !== id,
        );
        break;
      case "promotion":
        records.promotions = records.promotions.filter(
          (record) => record.id !== id,
        );
        break;
    }
  },
};
