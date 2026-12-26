"use client";

import { useAdminPath } from "@/components/admin/admin-surface-context";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  adminDeleteBlogImageAction,
  adminDeletePostAction,
  adminUploadBlogImageAction,
  adminUpsertPostAction,
} from "../actions-9c";

interface PostInput {
  id?: string;
  locale: "id" | "en";
  slug: string;
  title: string;
  excerpt: string;
  content_md: string;
  cover_image_path?: string | null;
  tags: string[];
  status: "draft" | "published";
  published_at?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
}

export function BlogEditorClient({ initial }: { initial?: PostInput | null }) {
  const toAdmin = useAdminPath();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [locale, setLocale] = useState<"id" | "en">(initial?.locale ?? "id");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [contentMd, setContentMd] = useState(initial?.content_md ?? "");
  const [coverUrl, setCoverUrl] = useState(initial?.cover_image_path ?? "");
  const [coverStoragePath, setCoverStoragePath] = useState<string | null>(null);
  const [tagsText, setTagsText] = useState((initial?.tags ?? []).join(", "));
  const [status, setStatus] = useState<"draft" | "published">(initial?.status ?? "draft");
  const [publishedAt, setPublishedAt] = useState(
    initial?.published_at ? initial.published_at.slice(0, 16) : "",
  );
  const [seoTitle, setSeoTitle] = useState(initial?.seo_title ?? "");
  const [seoDesc, setSeoDesc] = useState(initial?.seo_description ?? "");
  const [showPreview, setShowPreview] = useState(false);

  function autoSlug(val: string) {
    return val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120);
  }

  function handleUploadImage(
    e: React.ChangeEvent<HTMLInputElement>,
    target: "cover" | "inline",
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    const fd = new FormData();
    fd.set("file", file);
    startTransition(async () => {
      const res = await adminUploadBlogImageAction(fd);
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      if (target === "cover") {
        setCoverUrl(res.data.url);
        setCoverStoragePath(res.data.path);
      } else {
        setContentMd((prev) => `${prev}\n\n![Gambar artikel](${res.data.url})\n`);
      }
      setFeedback({ type: "ok", msg: "Gambar berhasil diunggah ke blog-images." });
    });
  }

  function handleRemoveCover() {
    const pathToRemove = coverStoragePath;
    setCoverUrl("");
    setCoverStoragePath(null);
    if (pathToRemove) {
      startTransition(async () => {
        await adminDeleteBlogImageAction(pathToRemove);
      });
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    startTransition(async () => {
      const res = await adminUpsertPostAction({
        id: initial?.id ?? null,
        locale,
        slug: slug.trim() || autoSlug(title),
        title,
        excerpt,
        content_md: contentMd,
        cover_image: coverUrl || null,
        tags,
        status,
        published_at: publishedAt ? new Date(publishedAt).toISOString() : null,
        seo_title: seoTitle || null,
        seo_description: seoDesc || null,
      });
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      setFeedback({ type: "ok", msg: "Artikel berhasil disimpan & halaman blog direvalidasi." });
      if (!initial?.id) {
        router.push(toAdmin(`/blog/${res.data.id}`));
      } else {
        router.refresh();
      }
    });
  }

  function handleDelete() {
    if (!initial?.id) return;
    if (!window.confirm("Hapus permanen artikel ini? Tindakan tidak dapat dibatalkan.")) return;
    startTransition(async () => {
      const res = await adminDeletePostAction(initial.id!);
      if (!res.ok) {
        setFeedback({ type: "err", msg: res.error });
        return;
      }
      router.push(toAdmin("/blog"));
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {feedback && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Konten Artikel</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="locale">Bahasa</Label>
                  <select
                    id="locale"
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as "id" | "en")}
                  >
                    <option value="id">Indonesia (id)</option>
                    <option value="en">English (en)</option>
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="title">Judul</Label>
                  <Input
                    id="title"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (!initial?.id && !slug) setSlug(autoSlug(e.target.value));
                    }}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="slug">Slug URL</Label>
                <Input
                  id="slug"
                  value={slug}
                  onChange={(e) => setSlug(autoSlug(e.target.value))}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="excerpt">Ringkasan ({excerpt.length}/350)</Label>
                <Textarea
                  id="excerpt"
                  rows={2}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="contentMd">Konten Markdown</Label>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer rounded-md border border-input px-2.5 py-1 text-xs hover:bg-muted">
                      Sisipkan Gambar
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        onChange={(e) => handleUploadImage(e, "inline")}
                      />
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setShowPreview((v) => !v)}
                    >
                      {showPreview ? "Mode Editor" : "Pratinjau Aman"}
                    </Button>
                  </div>
                </div>
                {showPreview ? (
                  <div className="prose prose-sm max-w-none rounded-lg border border-border bg-muted/20 p-4 dark:prose-invert">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeSanitize]}
                    >
                      {contentMd || "*Belum ada konten.*"}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <Textarea
                    id="contentMd"
                    rows={14}
                    className="font-mono text-xs"
                    value={contentMd}
                    onChange={(e) => setContentMd(e.target.value)}
                    required
                  />
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Publikasi & Penjadwalan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="status">Status</Label>
                <select
                  id="status"
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "draft" | "published")}
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published / Terjadwal</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="publishedAt">Jadwal Publikasi (opsional)</Label>
                <Input
                  id="publishedAt"
                  type="datetime-local"
                  value={publishedAt}
                  onChange={(e) => setPublishedAt(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  Isi waktu di masa depan untuk menjadwalkan artikel tampil otomatis.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tags">Kategori & Tag (pisahkan koma)</Label>
                <div className="flex flex-wrap gap-1.5 pb-1">
                  {["Servis", "Sewa", "Produk", "Tips"].map((preset) => {
                    const current = tagsText
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean);
                    const active = current.some(
                      (c) => c.toLowerCase() === preset.toLowerCase()
                    );
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? current.filter(
                                (c) => c.toLowerCase() !== preset.toLowerCase()
                              )
                            : [...current, preset];
                          setTagsText(next.join(", "));
                        }}
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium cursor-pointer ${
                          active
                            ? "border-[#0A3D91] bg-[#0A3D91] text-white"
                            : "border-border bg-background text-foreground hover:bg-muted"
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <Input
                  id="tags"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Servis, Sewa, Produk, Tips"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Gambar Sampul (rasio 16:9 disarankan)</Label>
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(e) => handleUploadImage(e, "cover")}
                />
                {coverUrl && (
                  <div className="space-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={coverUrl}
                      alt="Sampul artikel"
                      className="h-28 w-full rounded border object-cover"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleRemoveCover}
                    >
                      Hapus Sampul
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">SEO Metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="seoTitle">SEO Title ({seoTitle.length}/70)</Label>
                <Input
                  id="seoTitle"
                  maxLength={70}
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="seoDesc">SEO Description ({seoDesc.length}/160)</Label>
                <Textarea
                  id="seoDesc"
                  rows={3}
                  maxLength={160}
                  value={seoDesc}
                  onChange={(e) => setSeoDesc(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Menyimpan..." : "Simpan Artikel"}
            </Button>
            {initial?.id && (
              <Button
                type="button"
                variant="outline"
                className="border-destructive text-destructive hover:bg-destructive/10"
                disabled={isPending}
                onClick={handleDelete}
              >
                Hapus Artikel
              </Button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
