import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  getPhotoPolicyHistory,
  getPhotoReports,
  publishPhotoPolicy,
  resolvePhotoReport,
} from "@/lib/photo-discussion.functions";

export function PhotoDiscussionModeration({
  member,
  allowed,
}: {
  member: string | null | undefined;
  allowed: boolean;
}) {
  const client = useQueryClient();
  const reports = useQuery({
    queryKey: ["photo-reports", member],
    enabled: allowed && !!member,
    queryFn: () => getPhotoReports(),
  });
  const policy = useQuery({
    queryKey: ["photo-policy-admin", member],
    enabled: allowed && !!member,
    queryFn: () => getPhotoPolicyHistory(),
  });
  const [pending, setPending] = useState("");
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);

  async function save(key: string, action: () => Promise<unknown>, message: string) {
    setPending(key);
    setStatus("");
    setFailed(false);
    try {
      await action();
      setStatus(message);
    } catch (error) {
      setFailed(true);
      setStatus(error instanceof Error ? error.message : "Could not save the change.");
    } finally {
      setPending("");
    }
  }
  if (!allowed || !member) return null;
  return (
    <section className="space-y-4 rounded-xl border border-ink/25 bg-paper p-4">
      <h2 className="font-display text-xl">Photo reports and privacy</h2>
      {reports.isPending && <p role="status">Loading reports…</p>}
      {reports.isError && <p role="alert">Could not load photo reports.</p>}
      {reports.data?.length === 0 && <p>No open photo reports.</p>}
      {reports.data?.map((report) => (
        <article key={report.id} className="space-y-2 border-b border-ink/20 pb-4">
          <h3 className="font-bold">Reported {report.comment_id ? "comment" : "photo"}</h3>
          <p className="whitespace-pre-wrap">
            {report.photo_comments?.body ??
              report.photo_submissions?.caption ??
              "Caption unavailable"}
          </p>
          <p className="text-sm">
            <strong>Reason</strong> {report.reason}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!!pending}
              onClick={() => {
                void save(
                  report.id,
                  async () => {
                    await resolvePhotoReport({ data: { report: report.id, action: "dismiss" } });
                    await reports.refetch();
                  },
                  "Report dismissed.",
                );
              }}
            >
              Dismiss
            </Button>
            <Button
              type="button"
              disabled={!!pending}
              onClick={() => {
                void save(
                  report.id,
                  async () => {
                    await resolvePhotoReport({ data: { report: report.id, action: "hide" } });
                    await Promise.all([
                      reports.refetch(),
                      client.invalidateQueries({ queryKey: ["community-photo-queue"] }),
                    ]);
                  },
                  "Content removed from public view.",
                );
              }}
            >
              Hide reported content
            </Button>
          </div>
        </article>
      ))}
      {policy.data?.authorized && (
        <PolicyEditor
          key={policy.data.versions[0]?.version ?? 0}
          versions={policy.data.versions}
          busy={!!pending}
          publish={(body) =>
            save(
              "policy",
              async () => {
                await publishPhotoPolicy({ data: body });
                await policy.refetch();
              },
              "New photo policy published.",
            )
          }
        />
      )}
      {status && <p role={failed ? "alert" : "status"}>{status}</p>}
    </section>
  );
}

type Version = Awaited<ReturnType<typeof getPhotoPolicyHistory>>["versions"][number];
function PolicyEditor({
  versions,
  publish,
  busy,
}: {
  versions: Version[];
  publish: (value: string) => Promise<void>;
  busy: boolean;
}) {
  const current = versions[0];
  const [body, setBody] = useState(current?.body ?? "");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void publish(body);
  }
  return (
    <div className="space-y-3 border-t border-ink/20 pt-4">
      <h3 className="font-display">Photo submission policy</h3>
      <p>
        Publishing creates a new version. Future uploads require consent to that version, and
        historical consent records retain the version originally accepted.
      </p>
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          Policy wording
          <textarea
            className="mt-1 block w-full rounded border border-ink/35 bg-white p-3"
            rows={7}
            required
            minLength={40}
            maxLength={4000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy || body.trim() === current?.body}>
          Publish new policy version
        </Button>
      </form>
      {versions.map((version) => (
        <details key={version.version}>
          <summary className="cursor-pointer font-bold">
            Version {version.version} · {version.created_at.slice(0, 10)}
          </summary>
          <p className="whitespace-pre-wrap py-2">{version.body}</p>
        </details>
      ))}
    </div>
  );
}
