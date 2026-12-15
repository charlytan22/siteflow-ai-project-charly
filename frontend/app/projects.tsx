"use client";

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, type FormEvent } from "react";
import { NewReportForm, ReportReview, type Person } from "./report-workflow";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

type Project = { id: string; name: string };
type Task = { id: string; title: string; status: "open" | "done"; assignee_id: string | null };
type Issue = { id: string; title: string; description: string; tasks: Task[] };
type Report = {
  id: string;
  title: string;
  status: "draft" | "approved" | "rejected";
  source_text: string | null;
  draft_body: string | null;
  suggested_issue: string | null;
  draft_provider: string | null;
  assets: { id: string; kind: "photo" | "audio"; storage_path: string }[];
  issues: Issue[];
};
type Workspace = Project & { reports: Report[] };

export default function Projects() {
  if (!supabaseUrl || !supabaseKey) {
    return <p className="text-sm text-slate-400">Configure Supabase to sign in and view projects.</p>;
  }
  return <ProjectAccess url={supabaseUrl} publishableKey={supabaseKey} />;
}

function ProjectAccess({ url, publishableKey }: { url: string; publishableKey: string }) {
  const [client] = useState(() => createClient(url, publishableKey));
  const [session, setSession] = useState<Session | null>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, [client]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(form.get("email")),
        password: String(form.get("password")),
      });
      if (error) setError("Couldn't sign in. Check your credentials and try again.");
    } catch {
      setError("Sign-in is unavailable. Try again shortly.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setError("");
    setBusy(true);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) setError("Couldn't sign out. Try again.");
    } catch {
      setError("Couldn't sign out. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (session === undefined) return <p role="status">Checking your session…</p>;

  return (
    <section className="grid gap-4" aria-label="Project access">
      {session ? (
        <>
          <ProjectList key={session.user.id} session={session} client={client} />
          <button className="w-fit underline" disabled={busy} onClick={signOut}>Sign out</button>
        </>
      ) : (
        <form className="grid max-w-sm gap-3" onSubmit={signIn}>
          <label className="grid gap-1">Email
            <input className="rounded border border-slate-500 px-3 py-2" name="email" type="email" autoComplete="username" required />
          </label>
          <label className="grid gap-1">Password
            <input className="rounded border border-slate-500 px-3 py-2" name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="rounded bg-sky-300 px-4 py-2 font-semibold text-slate-900 disabled:opacity-50" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

async function projectRequest<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (response.status === 401) throw new Error("Session expired. Sign out and sign in again.");
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(typeof payload?.detail === "string" ? payload.detail : "Check your inputs and try again.");
  }
  return response.status === 204 ? undefined as T : response.json();
}

function useProjectData<T>(path: string, accessToken: string, revision = 0) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    projectRequest<T>(path, accessToken, { signal: controller.signal })
      .then((rows) => {
        if (controller.signal.aborted) return;
        setData(rows);
        setError("");
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [path, accessToken, revision]);
  return { data, error };
}

function ProjectList({ session, client }: { session: Session; client: SupabaseClient }) {
  const [selected, setSelected] = useState<Project>();
  const { data: projects, error } = useProjectData<Project[]>("/projects", session.access_token);

  if (selected) {
    return <ProjectWorkspace key={selected.id} project={selected} session={session} client={client} onBack={() => setSelected(undefined)} />;
  }

  if (error) return <p role="alert">{error}</p>;
  if (!projects) return <p role="status">Loading projects…</p>;
  if (projects.length === 0) return <p>No projects assigned yet.</p>;
  return (
    <div>
      <h2 className="mb-2 text-xl font-semibold">Your projects</h2>
      <ul className="grid gap-2">
        {projects.map((project) => (
          <li key={project.id}>
            <button className="flex w-full cursor-pointer items-center justify-between gap-3 rounded border border-slate-500 px-4 py-3 text-left hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300" onClick={() => setSelected(project)}>
              {project.name} <span aria-hidden="true">→</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProjectWorkspace({ project, session, client, onBack }: {
  project: Project; session: Session; client: SupabaseClient; onBack: () => void;
}) {
  const path = `/projects/${project.id}`;
  const [revision, setRevision] = useState(0);
  const [creating, setCreating] = useState(false);
  const [newReportId, setNewReportId] = useState<string>();
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [completing, setCompleting] = useState<string>();
  const [evidence, setEvidence] = useState<Record<string, string>>({});
  const { data, error } = useProjectData<Workspace>(path, session.access_token, revision);
  const { data: people, error: peopleError } = useProjectData<Person[]>(`${path}/people`, session.access_token);
  const tasks = data?.reports.flatMap((report) => report.issues.flatMap((issue) => issue.tasks)) ?? [];

  function refreshed(message: string) {
    setNotice(message);
    setRevision((value) => value + 1);
  }

  async function markDone(task: Task) {
    setCompleting(task.id);
    setActionError("");
    try {
      await projectRequest(`${path}/tasks/${task.id}/complete`, session.access_token, { method: "POST" });
      refreshed("Task marked done.");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Couldn't update the task.");
    } finally {
      setCompleting(undefined);
    }
  }

  async function showEvidence(asset: Report["assets"][number]) {
    setActionError("");
    try {
      const { data, error } = await client.storage.from("siteflow-evidence").createSignedUrl(asset.storage_path, 600);
      if (error || !data) throw new Error("Couldn't open the attachment.");
      setEvidence((current) => ({ ...current, [asset.id]: data.signedUrl }));
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Couldn't open the attachment.");
    }
  }

  return (
    <section className="grid gap-4" aria-label={project.name}>
      <button autoFocus className="w-fit cursor-pointer text-sky-300 underline underline-offset-4" onClick={onBack}>← All projects</button>
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{project.name}</h2>
        {data && <p className="mt-1 text-sm text-slate-300">{data.reports.length} reports · {tasks.filter((task) => task.status === "open").length} open tasks</p>}
      </div>
      {error && <p role="alert">{error}</p>}
      {peopleError && <p role="alert">Couldn&apos;t load project members. Try refreshing before assigning a task.</p>}
      {actionError && <p role="alert">{actionError}</p>}
      {notice && <p role="status" className="text-sky-300">{notice}</p>}
      {!data && !error && <p role="status">Loading reports…</p>}
      {data && <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">Reports</h3>
        {!creating && <button className="rounded bg-sky-300 px-3 py-2 font-semibold text-slate-900" onClick={() => setCreating(true)}>New report</button>}
      </div>}
      {creating && <NewReportForm onCancel={() => setCreating(false)} onCreate={async (input) => {
        const created = await projectRequest<{ id: string }>(`${path}/reports`, session.access_token, { method: "POST", body: JSON.stringify(input) });
        setNewReportId(created.id);
        setCreating(false);
        refreshed("Draft created. Review it before approving.");
      }} />}
      {data?.reports.length === 0 && <p>No reports yet.</p>}
      {data?.reports.map((report) => (
        <details className="rounded border border-slate-500" key={report.id} open={report.id === newReportId || undefined}>
          <summary className="cursor-pointer rounded px-4 py-3 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-sky-300">
            {report.title} <span className="ml-2 text-sm capitalize text-slate-300">{report.status}</span>
          </summary>
          <div className="grid gap-4 border-t border-slate-600 p-4">
            {report.source_text && <div><h4 className="font-semibold">Field note</h4><p className="whitespace-pre-wrap text-slate-300">{report.source_text}</p></div>}
            {report.assets.map((asset) => (
              <div key={asset.id} className="flex flex-wrap items-center gap-3">
                <button className="text-sky-300 underline" onClick={() => showEvidence(asset)}>{evidence[asset.id] ? "Refresh" : "Load"} {asset.kind}</button>
                {evidence[asset.id] && <a className="text-sky-300 underline" href={evidence[asset.id]} target="_blank" rel="noreferrer">Open {asset.kind} in a new tab</a>}
              </div>
            ))}
            {report.status !== "approved" ? <ReportReview report={report} people={people ?? []} userId={session.user.id} onReview={async (input) => {
              await projectRequest(`${path}/reports/${report.id}/review`, session.access_token, { method: "POST", body: JSON.stringify(input) });
              refreshed(input.decision === "draft" ? "Changes saved." : input.decision === "approved" ? "Report approved." : "Report rejected.");
            }} /> : report.draft_body && <div><h4 className="font-semibold">Report</h4><p className="whitespace-pre-wrap text-slate-300">{report.draft_body}</p></div>}
            {report.status !== "draft" && report.issues.length === 0 && <p>No issues recorded.</p>}
            {report.issues.map((issue) => (
              <section key={issue.id} className="grid gap-2 border-l border-slate-500 pl-4">
                <h4 className="font-semibold">Issue <span className="font-normal">· {issue.title}</span></h4>
                <p className="text-slate-300">{issue.description}</p>
                {issue.tasks.length > 0 && <ul className="grid gap-2" aria-label="Tasks">
                  {issue.tasks.map((task) => (
                    <li key={task.id} className="grid gap-1 rounded bg-slate-800 px-3 py-2">
                      <span>{task.title} <span className="ml-2 text-sm capitalize text-slate-300">{task.status}</span></span>
                      {task.assignee_id && <span className="text-sm text-slate-300">Assigned to {people?.find((person) => person.id === task.assignee_id)?.display_name ?? "a project member"}</span>}
                      {task.status === "open" && task.assignee_id === session.user.id && <button className="w-fit text-sky-300 underline" disabled={Boolean(completing)} onClick={() => markDone(task)}>{completing === task.id ? "Saving…" : "Mark done"}</button>}
                    </li>
                  ))}
                </ul>}
              </section>
            ))}
          </div>
        </details>
      ))}
    </section>
  );
}
