import React, { useCallback, useEffect, useState } from 'react';
import { FolderTree, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { api } from '../api/client';
import { useAuth } from '../hooks/useAuth';

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  color: string;
  postCount: number;
  parentCategory: string | null;
}

const EMPTY_FORM = { name: '', description: '', color: '#2563eb', parentCategory: '' };

export const Categories: React.FC = () => {
  const { user } = useAuth();
  const canWrite = ['super_admin', 'admin', 'editor'].includes(user?.role ?? '');

  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      setCategories(await api.get<Category[]>('/categories'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not load categories');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setForm({
      name: category.name,
      description: category.description,
      color: category.color,
      parentCategory: category.parentCategory ?? '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        color: form.color,
        parentCategory: form.parentCategory || null,
      };

      if (editing) {
        await api.put(`/categories/${editing.id}`, payload);
        toast.success('Category updated');
      } else {
        await api.post('/categories', payload);
        toast.success('Category created');
      }

      setIsModalOpen(false);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save category');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (category: Category) => {
    if (!window.confirm(`Delete "${category.name}"?`)) return;
    try {
      await api.delete(`/categories/${category.id}`);
      toast.success('Category deleted');
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not delete category');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">Categories</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Group posts by topic. Counts show published posts only.
          </p>
        </div>
        {canWrite && (
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus className="h-4 w-4" /> New category
          </button>
        )}
      </header>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center p-12">
            <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
          </div>
        ) : categories.length === 0 ? (
          <div className="p-12 text-center">
            <FolderTree className="mx-auto h-8 w-8 text-gray-400" />
            <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">No categories yet.</p>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500 dark:border-gray-800 dark:bg-gray-800/50 dark:text-gray-400">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Slug</th>
                <th className="px-4 py-3 font-medium">Description</th>
                <th className="px-4 py-3 text-right font-medium">Posts</th>
                {canWrite && <th className="px-4 py-3 text-right font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {categories.map((category) => (
                <tr key={category.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2 font-medium text-gray-900 dark:text-gray-100">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: category.color }}
                      />
                      {category.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500 dark:text-gray-400">
                    {category.slug}
                  </td>
                  <td className="max-w-md px-4 py-3 text-gray-600 dark:text-gray-400">
                    {category.description || '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-700 dark:text-gray-300">
                    {category.postCount}
                  </td>
                  {canWrite && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          className="rounded p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                          onClick={() => openEdit(category)}
                          aria-label={`Edit ${category.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {['super_admin', 'admin'].includes(user?.role ?? '') && (
                          <button
                            type="button"
                            className="rounded p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={() => handleDelete(category)}
                            aria-label={`Delete ${category.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-medium text-gray-900 dark:text-gray-100">
                {editing ? 'Edit category' : 'New category'}
              </h2>
              <button
                type="button"
                className="rounded p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="category-name">
                  Name
                </label>
                <input
                  id="category-name"
                  className="input"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  minLength={2}
                  maxLength={50}
                  required
                />
              </div>

              <div>
                <label className="label" htmlFor="category-description">
                  Description
                </label>
                <textarea
                  id="category-description"
                  className="input min-h-[80px]"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  maxLength={500}
                />
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="label" htmlFor="category-color">
                    Colour
                  </label>
                  <input
                    id="category-color"
                    type="color"
                    className="h-10 w-full cursor-pointer rounded-lg border border-gray-300 dark:border-gray-700"
                    value={form.color}
                    onChange={(event) => setForm({ ...form, color: event.target.value })}
                  />
                </div>
                <div className="flex-1">
                  <label className="label" htmlFor="category-parent">
                    Parent
                  </label>
                  <select
                    id="category-parent"
                    className="input"
                    value={form.parentCategory}
                    onChange={(event) => setForm({ ...form, parentCategory: event.target.value })}
                  >
                    <option value="">None</option>
                    {categories
                      .filter((category) => category.id !== editing?.id)
                      .map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={isSaving}>
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? 'Save changes' : 'Create category'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Categories;
