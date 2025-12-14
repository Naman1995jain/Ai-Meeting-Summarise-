"use client";

import React, { useEffect, useRef, useState } from "react";
import CardDetail from "../../components/card-detail";
import LoadingSpinner from "../../components/loading-spinner";
import Tag from "../../components/tag";
import { Folder, UserRound, Clock, Circle } from "lucide-react";
import { Task } from "../../lib/utils";
import { useSession } from "next-auth/react";
import { toast } from "react-hot-toast";

interface ApiTaskResponse { 
  status: boolean;
  status_code?: number;
  message?: string;
  data?: { task?: any };
}

export default function TaskPage({ params }: { params: { id: string } }) {
  // In newer Next.js versions `params` may be a Promise and must be unwrapped using React.use()
  // Use React.use if available; otherwise fall back to direct access for older versions.
  const paramsObj = (React as any).use ? (React as any).use(params) : params;
  const { id } = paramsObj as { id: string };
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const { data: session, status } = useSession();
  // Track whether we've performed the initial load for this component to avoid
  // showing a loading spinner / refetching when session/status toggles on tab focus.
  const initialLoadRef = useRef(true);

  useEffect(() => {
    const fetchTask = async () => {
      // If we've already loaded the task for this id, skip refetching.
      if (task && String((task as any).id) === String(id)) {
        // Ensure loading is false if we already have data
        setLoading(false);
        return;
      }

      // Only show the main loading state for the very first load. Subsequent
      // revalidations (e.g. session refresh on focus) should not force the
      // whole page into a loading state.
      if (initialLoadRef.current) setLoading(true);
      // If the session is still loading, wait for it to resolve
      if (status === "loading") {
        // don't change loading state here; the effect will re-run when status changes
        return;
      }

      // If user is unauthenticated, show a friendly message and stop
      if (status !== "authenticated") {
        setLoading(false);
        toast.error("Not authenticated. Please log in to view task details.");
        return;
      }
      try {
        // Backend exposes GET /v1/tasks/ (list). There is no GET /v1/tasks/{id} endpoint
        // in the current backend. Fetch the list and find the task by id.
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if ((session as any)?.accessToken) {
          headers["Authorization"] = `Bearer ${(session as any).accessToken}`;
        }

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/tasks/`, {
          method: "GET",
          headers,
        });

        if (!res.ok) {
          if (res.status === 403) {
            toast.error("Not authorized to view tasks. Please log in or check permissions.");
          }
          throw new Error(`Failed to fetch tasks: ${res.status}`);
        }

        const data: ApiTaskResponse = await res.json();
        const tasks = (data.data && (data.data as any).tasks) || [];

        const found = tasks.find((t: any) => String(t.id) === String(id));
        if (!found) {
          toast.error("Task not found");
          setTask(null);
          return;
        }

        // TaskResponse fields use snake_case aliases (see backend schema). urgent_items,
        // next_steps and summary_sections are returned as JSON strings. Normalize them.
        const parseMaybeString = (v: any) => {
          if (!v) return [];
          if (Array.isArray(v)) return v;
          try {
            return typeof v === "string" ? JSON.parse(v) : v;
          } catch (e) {
            return [];
          }
        };

        const meeting = found.meeting_summary || {};
        const quick = meeting.quick_recap || found.quick_recap || "";

        const urgentRaw = meeting.urgent_items || found.urgent_items || "[]";
        const nextRaw = meeting.next_steps || found.next_steps || "[]";
        const sectionsRaw = meeting.summary_sections || found.summary_sections || "[]";

        const normalized: Task = {
          id: found.id,
          originalInput: found.original_input || found.originalInput || "",
          title: found.title || "Untitled",
          quick_recap: quick,
          urgent_items: parseMaybeString(urgentRaw),
          next_steps: parseMaybeString(nextRaw),
          summary_sections: parseMaybeString(sectionsRaw),
          key_questions: parseMaybeString(found.key_questions || "[]"),
          status: found.status || "In Progress",
          project: found.project || "Unspecified",
          assignee: found.assignee || "Unassigned",
          createdAt: found.created_at || found.createdAt || new Date().toISOString(),
          feedback: found.feedback !== undefined ? found.feedback : null,
          model: found.model || "unknown",
        } as Task;

  setTask(normalized);
  initialLoadRef.current = false;
      } catch (error) {
        console.error("Error loading task detail:", error);
        toast.error("Failed to load task details");
        setTask(null);
      } finally {
        // Always clear the local loading flag. For subsequent runs we avoid
        // re-showing the global loading UI because of the guard above.
        setLoading(false);
      }
    };

    fetchTask();
  }, [id, session, status]);

  if (loading) return <LoadingSpinner fullScreen={true} />;
  if (!task) return <div className="p-8">Task not found</div>;

  return (
    // Use min-h-screen and normal flow so the whole page (header + content)
    // scrolls as a single document beneath the fixed navbar. Previously the
    // inner content used an overflow scroll which caused the title/header to
    // remain pinned while only the body scrolled.
    <main className="min-h-screen text-gray-100 login-hero">
      <div className="max-w-5xl mx-auto px-4 md:px-8 lg:px-12">
  {/* Header area (part of the document flow; will scroll with page) */}
  <div className="pt-36 pb-6">
          <header className="mb-8">
            <h1 className="text-4xl md:text-5xl font-roboto-serif font-semibold text-white leading-tight mb-3">{task.title}</h1>
            <div className="text-sm text-gray-300 mb-4">{new Date(task.createdAt).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>

            <div className="flex flex-wrap items-center gap-3 mb-4">
              {/* Project and Assignee display removed per request
              {task.project && (
                <Tag className="chip--large" ghost={true} icon={<Folder className="w-3 h-3" />} iconColor="rgba(255,255,255,0.95)"> {task.project} </Tag>
              )}

              */}

              <Tag className="chip--large" ghost={true} icon={<Circle className="w-3 h-3" />}> {task.status} </Tag>

              {/*
              {task.assignee && (
                <Tag className="chip--large" ghost={true} icon={<UserRound className="w-3 h-3" />} iconColor="rgba(255,255,255,0.95)"> {task.assignee} </Tag>
              )}

              <Tag className="chip--large" ghost={true} icon={<Clock className="w-3 h-3" />} iconColor="#60A5FA"> Created: {new Date(task.createdAt).toLocaleDateString()} </Tag>
              */}
            </div>

            <div className="border-t border-white/10 mt-6 pt-6" />
          </header>
        </div>

        {/* Content area — part of the document flow so scrolling moves header + content */}
        <div className="pb-44">
          <CardDetail task={task} hideHeader={true} fullWidth={true} onUpdateTask={async (u) => { /* delegate to caller via API in CardDetail */ }} />
        </div>
      </div>
    </main>
  );
}
