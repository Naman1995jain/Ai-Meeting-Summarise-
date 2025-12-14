import { formatDate, Task, statusColors } from "../lib/utils";
import Tag from "./tag";
import { Folder, UserRound, Timer, CircleCheck, Circle, Plus, ThumbsUp, ThumbsDown, Check } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { useSession } from "next-auth/react";
import { CheckTaskAPI, getCheckTaskStatus, createCheckTaskData } from "../lib/checkTaskUtils";
import { CheckActionTaskAPI, getCheckActionTaskStatus, createCheckActionTaskData } from "../lib/checkActionTaskUtils";
import DislikeFeedbackPopup from "./DislikeFeedbackPopup";

interface CardDetailProps {
  task: Task;
  onUpdateTask: (updatedTask: Task) => Promise<void>;
  hideHeader?: boolean;
  fullWidth?: boolean;
}

export default function CardDetail({ task, onUpdateTask, hideHeader = false, fullWidth = false }: CardDetailProps) {
  // Support hiding the internal header when the component is used inside a dedicated page
  // that renders its own large title and meta UI.
  const [actionItems, setActionItems] = useState<any[]>([]);  // Changed to array of objects
  const [tasksList, setTasksList] = useState<string[]>([]);
  const [subtasks, setSubtasks] = useState<any[]>([]);
  const [checkTasks, setCheckTasks] = useState<any[]>([]);
  const [checkActionTasks, setCheckActionTasks] = useState<any[]>([]);
  const [newActionItem, setNewActionItem] = useState("");
  const [newTask, setNewTask] = useState("");
  const [feedback, setFeedback] = useState<number | null>(task.feedback ?? null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [showDislikePopup, setShowDislikePopup] = useState(false);
  const { data: session } = useSession();

  // Sync actionItems and tasksList with task prop
  useEffect(() => {
    // Keep actionItems empty initially, will be populated by fetchActionItems
    setActionItems([]);
    // Populate tasksList from new summary_sections titles if available
    setTasksList(
      task.summary_sections && task.summary_sections.length
        ? task.summary_sections.map((s) => s.section_title)
        : []
    );
    
    // Sync feedback state with task prop
    setFeedback(task.feedback ?? null);
    
    // Fetch subtasks for this task
    fetchSubtasks();
    // Fetch action items for this task
    fetchActionItems();
    // Fetch check tasks for radio button states
    fetchCheckTasks();
    // Fetch check action tasks for action item button states
    fetchCheckActionTasks();
  }, [task]);

  // Apply completion status from checkTasks to actionItems and tasksList
  useEffect(() => {
    if (checkTasks.length > 0) {
      // Update tasks with completion status  
      setTasksList(prevItems =>
        prevItems.map(item => {
          const cleanItem = item.startsWith("✓ ") ? item.substring(2) : item;
          const isCompleted = getCheckTaskStatus(checkTasks, 'task', cleanItem, task.id);
          return isCompleted ? `✓ ${cleanItem}` : cleanItem;
        })
      );
    }
  }, [checkTasks, task.id]);

  // Apply completion status from checkActionTasks to actionItems
  useEffect(() => {
    // No longer needed since action items are now objects with completion status
    // The completion status comes from check_action_task table and is applied in rendering
  }, [checkActionTasks, task.id]);

  const fetchCheckTasks = async () => {
    // Backend check-tasks endpoint removed. Use local fallback (empty list)
    // so UI doesn't attempt network calls to a removed API.
    try {
      const checkTasksData = await CheckTaskAPI.getCheckTasks(task.id, (session as any)?.accessToken);
      setCheckTasks(checkTasksData || []);
    } catch (error) {
      console.error("Error fetching check tasks (fallback):", error);
      setCheckTasks([]);
    }
  };

  const fetchCheckActionTasks = async () => {
    // Backend check-action-tasks endpoint removed. Use local fallback.
    try {
      const checkActionTasksData = await CheckActionTaskAPI.getCheckActionTasks(task.id, (session as any)?.accessToken);
      setCheckActionTasks(checkActionTasksData || []);
    } catch (error) {
      console.error("Error fetching check action tasks (fallback):", error);
      setCheckActionTasks([]);
    }
  };

  const fetchActionItems = async () => {
    // Prefer the new `next_steps` array coming from backend (parsed already)
    const existingActionItems = task.next_steps && task.next_steps.length
      ? task.next_steps.map((step, idx) => ({ id: `ns-${idx}`, title: step.action, completed: false, task_id: task.id }))
      : ((task as any).actionItems && (task as any).actionItems !== "None" ? (task as any).actionItems.split(", ").map((item: string) => ({ id: `temp-${item}`, title: item.trim(), completed: false, task_id: task.id })) : []);

    setActionItems(existingActionItems);
  };

  const fetchSubtasks = async () => {
    // Subtasks were removed server-side. Use summary_sections as a fallback list
    const existingTasks = task.summary_sections && task.summary_sections.length
      ? task.summary_sections.map((s) => ({ id: `sec-${s.section_title}`, title: s.section_title, completed: false }))
      : [];
    setTasksList(existingTasks.map(t => t.title));
    setSubtasks(existingTasks);
  };

  const handleAddItem = async (type: 'action' | 'task') => {
    const isAction = type === 'action';
    const newItem = isAction ? newActionItem.trim() : newTask.trim();

    if (!newItem) return;

    // Since backend endpoints for action-items/subtasks were removed,
    // add the item locally in the component state so the UI remains usable.
    if (!task.id) {
      toast.error("Task must be saved before adding items");
      return;
    }

    if (isAction) {
      const newObj = {
        id: `temp-${Date.now()}`,
        title: newItem,
        completed: false,
        task_id: task.id,
      };
      setActionItems(prev => [...prev, newObj]);
      setNewActionItem("");
      toast.success("Action item added locally (no backend)");
    } else {
      setTasksList(prev => [...prev, newItem]);
      setNewTask("");
      toast.success("Subtask added locally (no backend)");
    }
  };

  const toggleItem = async (index: number, type: 'action' | 'task') => {
    const isAction = type === 'action';
    
    if (isAction) {
      // Handle action items (objects) - send to check_action_task API
      const actionItem = actionItems[index];
      if (!actionItem) return;
      // Toggle locally
      const updated = [...actionItems];
      updated[index] = { ...actionItem, completed: !actionItem.completed };
      setActionItems(updated);
      // Keep checkActionTasks in sync for any UI that reads it
      setCheckActionTasks(prev => {
        // local toggle: find matching title and toggle, otherwise append
        const found = prev.find((p: any) => p.action_item_title === actionItem.title && p.task_id === task.id);
        if (found) {
          return prev.map((p: any) => p === found ? { ...p, is_completed: found.is_completed ? 0 : 1 } : p);
        }
        return [...prev, { id: `local-${Date.now()}`, user_id: 'local', task_id: task.id, action_item_title: actionItem.title, is_completed: actionItem.completed ? 0 : 1, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }];
      });
    } else {
      // Handle task items (strings) - send to check_task API
      const currentItems = [...tasksList];
      const item = currentItems[index];

      if (item.startsWith("✓ ")) {
        currentItems[index] = item.substring(2);
      } else {
        currentItems[index] = `✓ ${item}`;
      }

      setTasksList(currentItems);

      // Get clean title for check_task API
      const cleanTitle = item.startsWith("✓ ") ? item.substring(2) : item;
      const isNowCompleted = !item.startsWith("✓ ") ? 1 : 0;

      // Backend check-tasks removed — only update local UI state.
      // checkTasks state is kept in sync via local stubs in fetchCheckTasks.
      // (We already updated tasksList above.)
    }
  };

  // Function to handle subtask clicking - sends 0 or 1 to check_task API
  const handleSubtaskToggle = async (subtask: any) => {
    // Backend check-tasks removed — toggle subtask completion locally.
    const updated = subtasks.map((s: any) => s.id === subtask.id ? { ...s, completed: !s.completed } : s);
    setSubtasks(updated);
    // Optionally reflect in tasksList if you show check marks based on subtasks
  };

  // Function to handle feedback update (like/dislike)
  const handleFeedbackUpdate = async (newFeedback: number | null, dislikeFeedbackText?: string | null) => {
    if (feedbackLoading) return;

    setFeedbackLoading(true);
    try {
      const token = (session as any)?.accessToken;
      if (!token) {
        toast.error("Authentication required");
        return;
      }

      const body: any = { feedback: newFeedback };
      if (dislikeFeedbackText !== undefined) {
        body.dislike_feedback = dislikeFeedbackText;
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/tasks/${task.id}/feedback`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        throw new Error('Failed to update feedback');
      }

      const data = await response.json();
      setFeedback(data.feedback);
      
      // Show success message
      if (newFeedback === 1) {
        toast.success("Thank you for your feedback!");
      } else if (newFeedback === 0) {
        if (dislikeFeedbackText) {
          toast.success("Thank you for your detailed feedback!");
        } else {
          toast.success("Feedback recorded");
        }
      }
    } catch (error) {
      console.error('Error updating feedback:', error);
      toast.error('Failed to update feedback');
    } finally {
      setFeedbackLoading(false);
    }
  };

  const handleLike = () => {
    const newFeedback = feedback === 1 ? null : 1;
    handleFeedbackUpdate(newFeedback);
  };

  const handleDislike = () => {
    // If already disliked, clear the feedback
    if (feedback === 0) {
      handleFeedbackUpdate(null);
    } else {
      // Show popup to collect optional feedback
      setShowDislikePopup(true);
    }
  };

  const handleDislikeFeedbackSubmit = (dislikeFeedbackText: string | null) => {
    // Submit dislike with optional feedback text
    handleFeedbackUpdate(0, dislikeFeedbackText);
  };

  console.log("Rendering CardDetail for task:", task);
  
  // Normalize key_questions into string[] for the KeyQuestions component
  const normalizedKeyQuestions: string[] = (() => {
    const k: any = (task as any).key_questions;
    if (!k) return [];
    // If it's already an array of strings
    if (Array.isArray(k)) {
      return k.map((q) => (typeof q === "string" ? q : (q?.question || q?.text || JSON.stringify(q)))).filter(Boolean);
    }

    if (typeof k === "string") {
      // Try parsing JSON
      try {
        const parsed = JSON.parse(k);
        if (Array.isArray(parsed)) return parsed.map((q) => String(q)).filter(Boolean);
        if (typeof parsed === "object") return Object.values(parsed).map((v) => String(v)).filter(Boolean);
      } catch (e) {
        // not JSON - continue
      }

      // Split by newline or comma as a fallback
      if (k.includes("\n")) return k.split("\n").map((s) => s.trim()).filter(Boolean);
      if (k.includes(",")) return k.split(",").map((s) => s.trim()).filter(Boolean);
      return [k.trim()].filter(Boolean);
    }

    if (typeof k === "object") {
      try {
        return Object.values(k).flatMap((v: any) => (Array.isArray(v) ? v.map(String) : [String(v)])).filter(Boolean);
      } catch (e) {
        return [String(k)];
      }
    }

    return [];
  })();

  return (
    <div className={`${fullWidth ? 'bg-transparent rounded-none' : 'bg-[#232424] rounded-[15px] overflow-hidden h-full'}`}>
        {!hideHeader && (
        <div className={`${fullWidth ? 'px-0 py-0 bg-transparent' : 'bg-[#3B3B3B] px-4 py-3'}`}>
          <h2 className="figma-main-heading">{task.title}</h2>
        </div>
      )}

      <div className={`${fullWidth ? 'px-0 py-0' : 'p-5'}`}>
        {!hideHeader && (
          <>
            <div className="flex items-center text-gray-400 text-sm mb-4">
              {formatDate(task.createdAt)}
            </div>

            <div className="flex flex-wrap gap-2 mb-6">
              {/* Project and Assignee display removed per request
              {task.project && (
                <Tag icon={<Folder className="w-4 h-4" fill="currentColor" />} iconColor="rgba(255,255,255,0.95)">
                  Project: {task.project}
                </Tag>
              )}

              {task.assignee && (
                <Tag icon={<UserRound className="w-4 h-4" fill="currentColor" />} iconColor="rgba(255,255,255,0.95)">
                  Assigned to: {task.assignee}
                </Tag>
              )}
              */}

              {/* Show created date instead of removed `time` field */}
              <Tag icon={<Timer className="w-4 h-4" />} iconColor="#60A5FA">
                Created: {formatDate(task.createdAt)}
              </Tag>

              <div className="text-xs px-2 py-1 bg-[#1A1A1A] border border-[#676564] rounded-full flex items-center gap-1 text-white">
                <Circle
                  size={10}
                  fill="currentColor"
                  className={`mr-1 ${statusColors[task.status as keyof typeof statusColors] || "text-gray-400"}`}
                />
                Status: {task.status}
              </div>
            </div>
          </>
        )}

        <div className="mb-6">
          <h3 className="figma-heading mb-2">Smart Summary</h3>
          <p className="figma-desc">{task.quick_recap || "No quick recap available"}</p>
        </div>

        {/* Project-level summaries generated by the AI (one section per project/topic) */}
        {/* Urgent items coming from AI analysis */}
        {task.urgent_items && task.urgent_items.length > 0 && (
          <div className="mb-6">
            <h3 className="figma-heading mb-2">Urgent Items</h3>
            <div className="figma-desc">
              <ul className="list-disc list-outside">
                {task.urgent_items.map((u: string, i: number) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Next steps produced by AI */}
        {task.next_steps && task.next_steps.length > 0 && (
          <div className="mb-6">
            <h3 className="figma-heading mb-2">Next Actions</h3>
            <div className="figma-desc">
              <ul className="list-disc list-outside">
                {task.next_steps.map((n: any, i: number) => (
                  <li key={i}>{n.action || String(n)}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Group project-level summaries by project prefix (e.g. 'AI Summarizer Project - Model Selection') */}
        <div className="mb-6">
          <h3 className="figma-heading mb-2">Smart Section</h3>
          {task.summary_sections && task.summary_sections.length ? (
            <div className="space-y-4">
              {(() => {
                // Group by the prefix before the first ' - ' so we render a project card with its subsections
                const groups: Record<string, any[]> = {};
                task.summary_sections.forEach((s: any) => {
                  const title = s.section_title || "Misc";
                  const parts = title.split(" - ");
                  const project = parts[0].trim() || "Misc";
                  const subsection = parts.length > 1 ? parts.slice(1).join(" - ").trim() : "";
                  if (!groups[project]) groups[project] = [];
                  groups[project].push({ ...s, subsection });
                });

                return Object.entries(groups).map(([projectName, sections]: any, pidx: number) => (
                  <div key={pidx} className="group p-3">
                    <div className="card-glass card-glass--wide w-full rounded-3xl bg-white/3 backdrop-blur-md border border-white/10 p-3">
                      <div className="flex items-center justify-between">
                        <h4 title={projectName} className="text-base md:text-lg font-bold text-white break-words leading-tight drop-shadow-sm">{projectName}</h4>
                        <div className="text-xs text-gray-400">{sections.length} item{sections.length > 1 ? 's' : ''}</div>
                      </div>
                      <div className="mt-3 space-y-3">
                        {sections.map((s: any, sidx: number) => (
                          <div key={sidx} className="border-t border-[#222] pt-3">
                            {s.subsection && <div className="text-sm font-medium text-gray-200">{s.subsection}</div>}
                            {/* Support both `priority` (older) and `status` (normalized by backend) keys */}
                            {(s.priority || s.status || s.state) && (
                              <div className="text-xs text-gray-300">Status: {s.priority || s.status || s.state}</div>
                            )}
                            {/* Render `content` (preferred) or join `details` array into a readable string */}
                            <p className="figma-desc mt-2 whitespace-pre-line">{s.content ?? (Array.isArray(s.details) ? s.details.map((d: any) => (typeof d === 'string' ? `• ${d}` : `• ${JSON.stringify(d)}`)).join('\n') : '')}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ));
              })()}
            </div>
          ) : (
            <p className="text-gray-500 text-sm">No project summaries available</p>
          )}
        </div>
          {/* Tasks UI removed - using AI-generated summary_sections as the source of truth */}

          {/* Subtasks removed - using project summaries instead */}

          {/* Check List removed - action items handled via Next Steps */}

          {/* Render Key Questions directly after Project Summaries */}
          {normalizedKeyQuestions.length > 0 && (
            <div className="mb-6">
              <h3 className="figma-heading mb-2">Key Questions</h3>
              <div className="figma-desc">
                <ul className="list-disc pl-5 space-y-1">
                  {normalizedKeyQuestions.map((question, idx) => (
                    <li key={idx} className="text-gray-200 text-sm">{question}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Feedback Buttons (glass effect) */}
  <div className="mt-6">
          <div className="flex items-center gap-2">
            <button
              onClick={handleLike}
              disabled={feedbackLoading}
              aria-label="Like this task"
              className={`inline-flex items-center justify-center p-0 transition-all select-none focus:outline-none ${feedbackLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <div className={`w-8 h-8 rounded-md flex items-center justify-center ${feedback === 1 ? '' : ''}`}>
                {feedback === 1 ? (
                  // Render a filled thumb when active
                  <ThumbsUp size={25} strokeWidth={0} fill="#9CA3AF" />
                ) : (
                  <ThumbsUp size={25} strokeWidth={2} color={'rgba(255,255,255,0.6)'} />
                )}
              </div>
            </button>

            <button
              onClick={handleDislike}
              disabled={feedbackLoading}
              aria-label="Dislike this task"
              className={`inline-flex items-center justify-center p-0 transition-all select-none focus:outline-none ${feedbackLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <div className={`w-8 h-8 rounded-md flex items-center justify-center ${feedback === 0 ? '' : ''}`}>
                {feedback === 0 ? (
                  <ThumbsDown size={25} strokeWidth={0} fill="#9CA3AF" />
                ) : (
                  <ThumbsDown size={25} strokeWidth={2} color={'rgba(255,255,255,0.6)'} />
                )}
              </div>
            </button>
          </div>
        </div>
  {/* Key Questions are rendered above (in this detail view). */}
      </div>

      {/* Dislike Feedback Popup */}
      <DislikeFeedbackPopup
        isOpen={showDislikePopup}
        onClose={() => setShowDislikePopup(false)}
        onSubmit={handleDislikeFeedbackSubmit}
      />
    </div>
  );
}