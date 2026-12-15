import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { apiFetch } from '../api/client';
import { Editor } from '../components/Editor';

type PageStatus = 'draft' | 'published';

interface PageRecord {
  title: string;
  slug: string;
  content: string;
  seoTitle?: string;
  seoDescription?: string;
}

interface PageFormData {
  title: string;
  content: string;
  seoTitle: string;
  seoDescription: string;
}

const initialFormData: PageFormData = {
  title: '',
  content: '',
  seoTitle: '',
  seoDescription: '',
};

export const CreatePage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const [formData, setFormData] = useState<PageFormData>(initialFormData);
  const [slug, setSlug] = useState('');
  const [isSlugEdited, setIsSlugEdited] = useState(false);
  const [isLoading, setIsLoading] = useState(isEditing);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!id) return;

    let active = true;
    const loadPage = async () => {
      try {
        const { data } = await apiFetch<PageRecord>(`/api/pages/${id}`);
        if (!active) return;
        setFormData({
          title: data.title,
          content: data.content,
          seoTitle: data.seoTitle ?? '',
          seoDescription: data.seoDescription ?? '',
        });
        setSlug(data.slug);
        setIsSlugEdited(true);
      } catch (error) {
        if (active) {
          toast.error(error instanceof Error ? error.message : 'Failed to load page');
          navigate('/pages', { replace: true });
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadPage();
    return () => {
      active = false;
    };
  }, [id, navigate]);

  useEffect(() => {
    if (isSlugEdited || !formData.title) return;
    setSlug(
      formData.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    );
  }, [formData.title, isSlugEdited]);

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
    if (errors[name]) {
      setErrors((current) => ({ ...current, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (formData.title.trim().length < 3) {
      nextErrors.title = 'Title must be at least 3 characters';
    }
    if (!formData.content.replace(/<[^>]*>/g, '').trim()) {
      nextErrors.content = 'Content is required';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (status: PageStatus) => {
    if (!validate()) {
      toast.error('Please fix the errors before saving');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        ...formData,
        title: formData.title.trim(),
        status,
        slug: slug || undefined,
      };
      if (id) {
        await apiFetch<PageRecord>(`/api/pages/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success('Page updated successfully');
      } else {
        await apiFetch<PageRecord>('/api/pages', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Page created successfully');
      }
      navigate('/pages');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save page');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/pages')}
            className="rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label="Back to pages"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {isEditing ? 'Edit Page' : 'Create New Page'}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isEditing ? 'Update your page content' : 'Write and publish a static page'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void handleSubmit('draft')}
            disabled={isSaving}
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <Save className="h-4 w-4" />
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit('published')}
            disabled={isSaving}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Update Page' : 'Publish Page'}
          </button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <div>
              <label htmlFor="title" className="mb-1 block text-sm font-medium">
                Title
              </label>
              <input
                id="title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2 dark:border-gray-600"
                placeholder="Enter page title..."
              />
              {errors.title && <p className="mt-1 text-sm text-red-500">{errors.title}</p>}
            </div>

            <div>
              <label htmlFor="slug" className="mb-1 block text-sm font-medium">
                Slug
              </label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">/</span>
                <input
                  id="slug"
                  value={slug}
                  onChange={(event) => {
                    setSlug(
                      event.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, '')
                    );
                    setIsSlugEdited(true);
                  }}
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2 dark:border-gray-600"
                  placeholder="page-slug"
                />
              </div>
            </div>

            <div>
              <span className="mb-1 block text-sm font-medium">Content</span>
              <Editor
                value={formData.content}
                onChange={(content) => setFormData((current) => ({ ...current, content }))}
                placeholder="Write your page content..."
              />
              {errors.content && <p className="mt-1 text-sm text-red-500">{errors.content}</p>}
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <h2 className="font-semibold">Search Engine Optimization</h2>
            <div>
              <label htmlFor="seoTitle" className="mb-1 block text-sm font-medium">
                SEO title
              </label>
              <input
                id="seoTitle"
                name="seoTitle"
                value={formData.seoTitle}
                onChange={handleChange}
                maxLength={60}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2 dark:border-gray-600"
              />
              <p className="mt-1 text-xs text-gray-500">{formData.seoTitle.length}/60 characters</p>
            </div>
            <div>
              <label htmlFor="seoDescription" className="mb-1 block text-sm font-medium">
                Meta description
              </label>
              <textarea
                id="seoDescription"
                name="seoDescription"
                value={formData.seoDescription}
                onChange={handleChange}
                maxLength={160}
                rows={3}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2 dark:border-gray-600"
              />
              <p className="mt-1 text-xs text-gray-500">
                {formData.seoDescription.length}/160 characters
              </p>
            </div>
          </section>
        </div>

        <aside>
          <section className="rounded-lg border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <h2 className="mb-2 font-semibold">URL preview</h2>
            <p className="break-all text-sm text-gray-600 dark:text-gray-400">
              {window.location.origin}/{slug || 'page-slug'}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default CreatePage;
