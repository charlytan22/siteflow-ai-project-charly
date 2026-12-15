"use client";

import { useRef, useState, type FormEvent } from "react";

export type Person = { id: string; display_name: string };
type NewReport = { id: string; title: string; note: string; use_ai: boolean; mime?: string; media?: string };
type Review = { title: string; draft: string; issue: string; task: string; assignee_id: string | null; decision: "draft" | "approved" | "rejected" };

const field = "w-full rounded border border-slate-500 px-3 py-2";
const primary = "rounded bg-sky-300 px-3 py-2 font-semibold text-slate-900 disabled:opacity-50";
const secondary = "rounded border border-slate-500 px-3 py-2 hover:bg-slate-800 disabled:opacity-50";
const fileTypes: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4",
};

function encodeFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1]);
    reader.onerror = () => reject(new Error("Couldn't read the attachment."));
    reader.readAsDataURL(file);
  });
}

export function NewReportForm({ onCreate, onCancel }: { onCreate: (report: NewReport) => Promise<void>; onCancel: () => void }) {
  const id = useRef<string>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const useAI = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "ai";
    const file = form.get("file");
    const note = String(form.get("note") ?? "").trim();
    setError("");
    setBusy(true);
    try {
      id.current ??= crypto.randomUUID();
      const input: NewReport = { id: id.current, title: String(form.get("title") ?? "").trim(), note, use_ai: useAI };
      if (file instanceof File && file.size) {
        const mime = fileTypes[file.name.split(".").pop()?.toLowerCase() ?? ""];
        if (!mime) throw new Error("Choose a JPG, PNG, WebP, MP3, WAV, OGG, or M4A file.");
        if (file.size > 5 * 1024 * 1024) throw new Error("Choose a file up to 5 MB.");
        input.mime = mime;
        input.media = await encodeFile(file);
      }
      if (!note && (!useAI || !input.media)) throw new Error("Add a field note, or use an attachment with AI.");
      await onCreate(input);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Couldn't create the draft.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="grid gap-3 rounded border border-slate-500 p-4" onSubmit={submit}>
    <h4 className="font-semibold">New field report</h4>
    <label className="grid gap-1">Title<input className={field} name="title" maxLength={120} required /></label>
    <label className="grid gap-1">Field note<textarea className={field} name="note" maxLength={6000} rows={4} /></label>
    <label className="grid gap-1">Photo or audio (optional, 5 MB max)
      <input className={field} name="file" type="file" accept={Object.keys(fileTypes).map((extension) => `.${extension}`).join(",")} />
    </label>
    <p className="text-sm text-slate-300">Use sample data with AI. Manual draft saves your note without sending it to Gemini.</p>
    {busy && <p role="status">Creating draft…</p>}
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <button className={primary} value="manual" disabled={busy}>Create manual draft</button>
      <button className={secondary} value="ai" disabled={busy}>Generate with AI</button>
      <button className="px-3 py-2 underline" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
    </div>
  </form>;
}

export function ReportReview({ report, people, userId, onReview }: {
  report: { title: string; draft_body: string | null; suggested_issue: string | null; draft_provider: string | null; status: string };
  people: Person[]; userId: string; onReview: (review: Review) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const action = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value");
    const decision = action === "approved" || action === "rejected" ? action : "draft";
    const issue = String(form.get("issue") ?? "").trim();
    const task = String(form.get("task") ?? "").trim();
    const assignee = String(form.get("assignee") ?? "") || null;
    if (decision === "approved" && issue && (!task || !assignee)) {
      setError("Enter a task and choose an assignee for this issue.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await onReview({ title: String(form.get("title")), draft: String(form.get("draft")), issue, task, assignee_id: assignee, decision });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Couldn't save the review.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="grid gap-3" onSubmit={submit}>
    <p className="text-sm text-slate-300">{report.draft_provider === "gemini" ? "Drafted with Gemini. Check it against the field evidence." : "Manual draft"}</p>
    <label className="grid gap-1">Report title<input className={field} name="title" defaultValue={report.title} required maxLength={120} /></label>
    <label className="grid gap-1">Report draft<textarea className={field} name="draft" defaultValue={report.draft_body ?? ""} required maxLength={6000} rows={4} /></label>
    <label className="grid gap-1">Issue (optional)<input className={field} name="issue" defaultValue={report.suggested_issue ?? ""} maxLength={120} /></label>
    <label className="grid gap-1">Follow-up task<input className={field} name="task" maxLength={160} /></label>
    <label className="grid gap-1">Assignee<select className={`${field} bg-slate-900`} name="assignee" defaultValue="">
      <option value="">Choose a project member</option>
      {people.map((person) => <option key={person.id} value={person.id}>{person.display_name}{person.id === userId ? " (me)" : ""}</option>)}
    </select></label>
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    {busy && <p role="status">Saving review…</p>}
    <div className="flex flex-wrap gap-2">
      <button className={secondary} value="draft" disabled={busy}>{report.status === "rejected" ? "Reopen draft" : "Save edits"}</button>
      {report.status === "draft" && <>
        <button className={primary} value="approved" disabled={busy}>Approve report</button>
        <button className={secondary} value="rejected" disabled={busy}>Reject report</button>
      </>}
    </div>
  </form>;
}
