"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatApiError } from "@/services/api-client";
import {
  hideEssAdminFeedPost,
  hideEssAdminStory,
  loadEssAdminFeedPostLikes,
  loadEssAdminFeedPosts,
  loadEssAdminStories,
  type EssAdminFeedLike,
  type EssAdminFeedPost,
  type EssAdminStory,
} from "@/services/employee-app-admin-service";

type Tab = "posts" | "stories";

export function EmployeeAppFeedPage() {
  const [tab, setTab] = useState<Tab>("posts");
  const [posts, setPosts] = useState<EssAdminFeedPost[]>([]);
  const [stories, setStories] = useState<EssAdminStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [likesPost, setLikesPost] = useState<EssAdminFeedPost | null>(null);
  const [likes, setLikes] = useState<EssAdminFeedLike[]>([]);
  const [likesLoading, setLikesLoading] = useState(false);
  const [likesError, setLikesError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === "posts") {
        setPosts((await loadEssAdminFeedPosts({ page: 1, page_size: 50 })).items);
      } else {
        setStories((await loadEssAdminStories({ page: 1, page_size: 50 })).items);
      }
    } catch (err) {
      setError(formatApiError(err, "Failed to load feed"));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!likesPost) {
      setLikes([]);
      setLikesError(null);
      return;
    }
    let cancelled = false;
    setLikesLoading(true);
    setLikesError(null);
    loadEssAdminFeedPostLikes(likesPost.id)
      .then((rows) => {
        if (!cancelled) setLikes(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          setLikes([]);
          setLikesError(formatApiError(err, "Failed to load likes"));
        }
      })
      .finally(() => {
        if (!cancelled) setLikesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [likesPost]);

  async function hide(id: string) {
    setActingId(id);
    try {
      if (tab === "posts") await hideEssAdminFeedPost(id);
      else await hideEssAdminStory(id);
      await load();
    } catch (err) {
      setError(formatApiError(err, "Hide failed"));
    } finally {
      setActingId(null);
    }
  }

  const colSpan = tab === "posts" ? 6 : 5;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Feed moderation"
        description="Hide workplace feed posts and stories from the mobile app."
      />

      <div className="flex gap-2">
        {(
          [
            ["posts", "Posts"],
            ["stories", "Stories"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            type="button"
            size="sm"
            variant={tab === id ? "default" : "outline"}
            className="cursor-pointer transition-colors duration-200"
            onClick={() => setTab(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      {error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Author</th>
              <th className="px-3 py-2 font-medium">
                {tab === "posts" ? "Caption" : "Expires"}
              </th>
              {tab === "posts" ? (
                <th className="px-3 py-2 font-medium">Likes</th>
              ) : null}
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Created</th>
              <th className="px-3 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={colSpan} className="px-3 py-6 text-muted-foreground">
                  Loading…
                </td>
              </tr>
            ) : tab === "posts" ? (
              posts.length === 0 ? (
                <tr>
                  <td colSpan={colSpan} className="px-3 py-6 text-muted-foreground">
                    No posts.
                  </td>
                </tr>
              ) : (
                posts.map((row) => (
                  <tr key={row.id} className="border-t border-border">
                    <td className="px-3 py-2">
                      <div className="font-medium">{row.author_name ?? "—"}</div>
                      <div className="text-xs text-muted-foreground">
                        {row.author_employee_code ?? ""}
                      </div>
                    </td>
                    <td className="max-w-xs truncate px-3 py-2 text-xs">
                      {row.caption || "—"}
                    </td>
                    <td className="px-3 py-2">
                      {(row.like_count ?? 0) > 0 ? (
                        <button
                          type="button"
                          className="cursor-pointer tabular-nums text-sm font-medium text-foreground underline-offset-2 transition-colors duration-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={() => setLikesPost(row)}
                        >
                          {row.like_count}
                        </button>
                      ) : (
                        <span className="tabular-nums text-muted-foreground">0</span>
                      )}
                      <span className="ml-2 text-xs text-muted-foreground">
                        · {row.comment_count ?? 0} comments
                      </span>
                    </td>
                    <td className="px-3 py-2">{row.status}</td>
                    <td className="px-3 py-2 text-xs tabular-nums">
                      {row.created_at?.slice(0, 19) ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      {row.status !== "hidden" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="cursor-pointer transition-colors duration-200"
                          disabled={actingId === row.id}
                          onClick={() => void hide(row.id)}
                        >
                          Hide
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">Hidden</span>
                      )}
                    </td>
                  </tr>
                ))
              )
            ) : stories.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="px-3 py-6 text-muted-foreground">
                  No stories.
                </td>
              </tr>
            ) : (
              stories.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    <div className="font-medium">{row.author_name ?? "—"}</div>
                    <div className="text-xs text-muted-foreground">
                      {row.author_employee_code ?? ""}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-xs tabular-nums">
                    {row.expires_at?.slice(0, 19) ?? "—"}
                  </td>
                  <td className="px-3 py-2">{row.status}</td>
                  <td className="px-3 py-2 text-xs tabular-nums">
                    {row.created_at?.slice(0, 19) ?? "—"}
                  </td>
                  <td className="px-3 py-2">
                    {row.status !== "hidden" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="cursor-pointer transition-colors duration-200"
                        disabled={actingId === row.id}
                        onClick={() => void hide(row.id)}
                      >
                        Hide
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Hidden</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {likesPost ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200"
          role="presentation"
          onClick={() => setLikesPost(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="feed-likes-title"
            className="flex max-h-[min(90vh,560px)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/15 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 id="feed-likes-title" className="text-sm font-semibold text-foreground">
                Likes
              </h2>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="cursor-pointer transition-colors duration-200"
                onClick={() => setLikesPost(null)}
              >
                Close
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {likesLoading ? (
                <p className="py-6 text-sm text-muted-foreground">Loading…</p>
              ) : likesError ? (
                <p className="py-6 text-sm text-destructive">{likesError}</p>
              ) : likes.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">No likes yet.</p>
              ) : (
                <ul className="space-y-3">
                  {likes.map((row) => (
                    <li key={row.id} className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">
                          {row.employee_name}
                        </div>
                        {row.employee_code ? (
                          <div className="truncate text-xs text-muted-foreground">
                            {row.employee_code}
                          </div>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {row.created_at?.slice(0, 16).replace("T", " ") ?? ""}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
