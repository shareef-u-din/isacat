import "server-only";

import {
  assertValidFamilyHierarchy,
  type FamilyInput,
  type ProductFamily,
} from "@/features/families/family-schema";
import type { Product } from "@/features/products/product-schema";
import { familyRepository } from "@/services/repositories/family-repository";
import { productService } from "@/services/product-service";
import { CatalogRuleError } from "@/features/commerce/commerce-rules";

export class FamilyNotFoundError extends Error {
  constructor() {
    super("Product family not found.");
    this.name = "FamilyNotFoundError";
  }
}

export class ProductNotAssignedToFamilyError extends Error {
  constructor() {
    super("Product is not assigned to this family.");
    this.name = "ProductNotAssignedToFamilyError";
  }
}

export const familyService = {
  async list(): Promise<ProductFamily[]> {
    const families = await familyRepository.findAll();
    assertValidFamilyHierarchy(families);
    return families.sort(
      (left, right) =>
        left.sortOrder - right.sortOrder || left.name.localeCompare(right.name),
    );
  },
  async save(input: FamilyInput, id?: string): Promise<ProductFamily> {
    const families = await familyRepository.findAll();
    if (id && !families.some((family) => family.id === id))
      throw new CatalogRuleError("Family not found.", 404);
    if (
      families.some(
        (family) =>
          family.id !== id &&
          family.parentId === input.parentId &&
          family.name.toLowerCase() === input.name.toLowerCase(),
      )
    ) {
      throw new CatalogRuleError(
        "A family with this name already exists under this parent.",
        409,
      );
    }
    try {
      assertValidFamilyHierarchy([
        ...families.filter((family) => family.id !== id),
        { ...input, id: id ?? "new-family" },
      ]);
    } catch (error) {
      if (error instanceof Error) throw new CatalogRuleError(error.message);
      throw error;
    }
    return familyRepository.save(input, id);
  },
  async delete(id: string): Promise<boolean> {
    const [families, products] = await Promise.all([
      familyRepository.findAll(),
      productService.list(),
    ]);
    if (
      families.some((family) => family.parentId === id) ||
      products.some((product) => product.familyId === id)
    ) {
      throw new CatalogRuleError(
        "Move this family's products and child families before deleting it.",
        409,
      );
    }
    return familyRepository.delete(id);
  },

  async assignProduct(
    familyId: string,
    productId: string,
  ): Promise<Product | null> {
    if (!(await familyRepository.findById(familyId))) {
      throw new FamilyNotFoundError();
    }
    return productService.setFamily(productId, familyId);
  },

  async removeProduct(
    familyId: string,
    productId: string,
  ): Promise<Product | null> {
    if (!(await familyRepository.findById(familyId))) {
      throw new FamilyNotFoundError();
    }

    const product = await productService.getById(productId);
    if (!product) {
      return null;
    }
    if (product.familyId !== familyId) {
      throw new ProductNotAssignedToFamilyError();
    }
    throw new CatalogRuleError(
      "Products require a family. Move this product to another family instead.",
      409,
    );
  },
};
