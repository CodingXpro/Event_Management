import { useState, type FormEvent } from "react";
import { ChevronDown, Plus, Tags } from "lucide-react";
import { api, apiErrorMessage } from "../api";
import type { Category } from "../types";

function flattenCategories(
  categories: Category[],
  depth = 0,
): { id: string; label: string }[] {
  return categories.flatMap((category) => [
    { id: category.id, label: `${"— ".repeat(depth)}${category.name}` },
    ...flattenCategories(category.children ?? [], depth + 1),
  ]);
}

function CategoryNode({ category }: { category: Category }) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = Boolean(category.children?.length);

  return (
    <li>
      <div className="tree-node">
        <span className="tree-node-name">
          <Tags size={15} />
          {category.name}
        </span>
        {hasChildren && (
          <button
            type="button"
            className="tree-toggle"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-label={`${expanded ? "Collapse" : "Expand"} ${category.name} subcategories`}
            title={`${expanded ? "Collapse" : "Expand"} subcategories`}
          >
            <ChevronDown
              size={16}
              className={expanded ? "" : "tree-chevron-collapsed"}
            />
          </button>
        )}
      </div>
      {expanded && hasChildren && (
        <CategoryNodes items={category.children ?? []} />
      )}
    </li>
  );
}

function CategoryNodes({ items }: { items: Category[] }) {
  return (
    <ul className="tree-list">
      {items.map((category) => (
        <CategoryNode key={category.id} category={category} />
      ))}
    </ul>
  );
}

export default function CategoryManager({
  categories,
  onCreated,
  onError,
}: {
  categories: Category[];
  onCreated: () => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [busy, setBusy] = useState(false);
  const options = flattenCategories(categories);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post("/categories", { name, parentId: parentId || null });
      setName("");
      setParentId("");
      onCreated();
    } catch (error) {
      onError(apiErrorMessage(error, "Could not create category"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="category-layout">
      <form className="panel category-form" onSubmit={submit}>
        <h3>Add category</h3>
        <p className="muted">
          Create a root category or nest it under another category.
        </p>
        <label>
          Category name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={80}
            required
            placeholder="e.g. Workshops"
          />
        </label>
        <label>
          Parent category
          <select
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
          >
            <option value="">No parent (top level)</option>
            {options.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </select>
        </label>
        <button className="primary" disabled={busy}>
          <Plus size={16} />
          Add category
        </button>
      </form>
      <div className="panel category-tree">
        <h3>Category structure</h3>
        {categories.length === 0 ? (
          <p className="muted">No categories yet.</p>
        ) : (
          <CategoryNodes items={categories} />
        )}
      </div>
    </div>
  );
}
