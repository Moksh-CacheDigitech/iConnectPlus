"use client";

import { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatApiError } from "@/services/api-client";
import {
  hideEssAdminFeedPost,
  hideEssAdminStory,
  loadEssAdminFeedPosts,
  loadEssAdminStories,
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
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Author</th>
              <th className="px-3 py-2 font-medium">{tab === "posts" ? "Caption" : "Expires"}</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Created</th>
              <th className="px-3 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-muted-foreground">
                  Loading…
                </td>
              </tr>
            ) : tab === "posts" ? (
              posts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-muted-foreground">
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
                    <td className="max-w-xs truncate px-3 py-2 text-xs">{row.caption || "—"}</td>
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
                <td colSpan={5} className="px-3 py-6 text-muted-foreground">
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
    </div>
  );
}
