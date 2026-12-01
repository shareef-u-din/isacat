"use client";

import { FolderTree } from "lucide-react";
import type { ProductFamily } from "@/features/families/family-schema";

interface FamilyTreeNode {
  family: ProductFamily;
  children: FamilyTreeNode[];
}

interface FamilyTreeProps {
  families: ProductFamily[];
  selectedFamilyId: string | null;
  productCounts: ReadonlyMap<string, number>;
  onSelect: (familyId: string) => void;
}

interface FamilyTreeItemsProps {
  nodes: FamilyTreeNode[];
  selectedFamilyId: string | null;
  productCounts: ReadonlyMap<string, number>;
  onSelect: (familyId: string) => void;
  nested?: boolean;
}

function buildTree(families: ProductFamily[]): FamilyTreeNode[] {
  const nodes: FamilyTreeNode[] = families.map((family) => ({
    family,
    children: [],
  }));
  const byId = new Map(nodes.map((node) => [node.family.id, node]));
  const roots: FamilyTreeNode[] = [];

  for (const node of nodes) {
    const parent = node.family.parentId
      ? byId.get(node.family.parentId)
      : undefined;
    if (parent) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

function FamilyTreeItems({
  nodes,
  selectedFamilyId,
  productCounts,
  onSelect,
  nested = false,
}: FamilyTreeItemsProps) {
  return (
    <ul
      aria-label={nested ? undefined : "Product families"}
      className={`family-tree ${nested ? "family-tree--nested" : ""}`}
    >
      {nodes.map(({ family, children }) => (
        <li key={family.id}>
          <button
            type="button"
            aria-pressed={selectedFamilyId === family.id}
            className={`family-tree-button btn d-flex align-items-center gap-2 px-2 py-2 ${
              selectedFamilyId === family.id ? "fw-semibold" : ""
            }`}
            onClick={() => onSelect(family.id)}
          >
            <FolderTree
              aria-hidden="true"
              className="text-primary flex-shrink-0"
              size={16}
            />
            <span className="flex-grow-1 text-truncate">{family.name}</span>
            <span className="badge text-bg-light">
              {productCounts.get(family.id) ?? 0}
            </span>
          </button>
          {children.length > 0 && (
            <FamilyTreeItems
              nodes={children}
              selectedFamilyId={selectedFamilyId}
              productCounts={productCounts}
              onSelect={onSelect}
              nested
            />
          )}
        </li>
      ))}
    </ul>
  );
}

export function FamilyTree({
  families,
  selectedFamilyId,
  productCounts,
  onSelect,
}: FamilyTreeProps) {
  return (
    <FamilyTreeItems
      nodes={buildTree(families)}
      selectedFamilyId={selectedFamilyId}
      productCounts={productCounts}
      onSelect={onSelect}
    />
  );
}
