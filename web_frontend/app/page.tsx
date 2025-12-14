"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import InputForm from "./components/input-form";
import CardGrid from "./components/card-grid";
import ChatBar from "./components/chat-bar";
import CardDetail from "./components/card-detail";
import TaskPopup from "./components/task-popup";
import TaskEditCard from "./components/task-edit-card";
// Subscription prompt modal removed — redirect to subscription page instead
import LoginPopup from "./components/login-popup";
import ProcessingPopup from "./components/processing-popup";
import ErrorPopup from "./components/error-popup";
import Navbar from "./components/navbar";
import { Task } from "./lib/utils";
import { AIModel } from "./lib/aimodels";
import { SubscriptionAPI, isLimitError, extractLimitInfo } from "./lib/subscriptionUtils";
import { toast } from "react-hot-toast";
import { useIsMobile } from "./hooks/useIsMobile";
// Navbar is rendered globally in layout.tsx

interface ApiTask {
  id: string;
  user_id?: string;
  originalInput?: string;
  title?: string;
  // new backend fields (stored as JSON strings where noted)
  quick_recap?: string;
  urgent_items?: string; // JSON string
  next_steps?: string; // JSON string
  summary_sections?: string; // JSON string
  key_questions?: string; // JSON string
  status?: string;
  project?: string;
  assignee?: string;
  created_at?: string;
  feedback?: number;
  model?: string;
}

interface ApiResponse {
  status: boolean;
  status_code: number;
  message: string;
  data: {
    tasks: ApiTask[];
  };
}

export default function Home() {
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskPopupOpen, setIsTaskPopupOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [confirmBeforeSave, setConfirmBeforeSave] = useState<boolean>(true);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState<boolean>(false);
  const [isSavingTask, setIsSavingTask] = useState<boolean>(false);
  const [originalInput, setOriginalInput] = useState<string>("");
  const [showLoginPopup, setShowLoginPopup] = useState<boolean>(false);
  const [pendingSubmission, setPendingSubmission] = useState<{
    kind: "text" | "audio";
    content: string | File;
    model: AIModel;
  } | null>(null);
  
  // Error popup state
  const [showErrorPopup, setShowErrorPopup] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  
  // Background processing state removed — simplified flow (no "Wait outside")
  
  // Subscription-related state
  const [showSubscriptionPrompt, setShowSubscriptionPrompt] = useState<boolean>(false);
  const [subscriptionData, setSubscriptionData] = useState<{
    subscription_link: string;
    daily_limit: number;
    current_count: number;
  }>({
    subscription_link: "",
    daily_limit: 10,
    current_count: 0
  });
  
  const { data: session, status } = useSession();
  const router = useRouter();
  const isMobile = useIsMobile(768);

  // Overlay state (listening overlay open)
  const [isOverlayOpen, setIsOverlayOpen] = useState<boolean>(false);

  // Load settings from localStorage
  // Listen for global requests to open the login popup (dispatched by Navbar)
  useEffect(() => {
    const handleOpenLogin = (event: CustomEvent) => {
      setShowLoginPopup(true);
      // Store redirect target if provided
      if (event.detail && event.detail.redirectTo) {
        try {
          sessionStorage.setItem('postLoginRedirect', event.detail.redirectTo);
        } catch (e) {
          console.error('Failed to store redirect target:', e);
        }
      }
    };
    window.addEventListener('open-login-popup', handleOpenLogin as EventListener);

    return () => {
      window.removeEventListener('open-login-popup', handleOpenLogin as EventListener);
    };
  }, []);

  // Load settings from localStorage
  useEffect(() => {
    const savedSettings = localStorage.getItem("dotAppSettings");
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      setConfirmBeforeSave(settings.confirmBeforeSave);
    }
  }, []);

  // Restore pending submission from localStorage (for mobile flow)
  useEffect(() => {
    if (status === 'authenticated') {
      try {
        const saved = localStorage.getItem('pendingSubmission');
        if (saved) {
          const submission = JSON.parse(saved);
          
          // Restore text submissions
          if (submission.kind === 'text') {
            setPendingSubmission(submission);
          } 
          // Restore audio submissions - convert base64 back to File
          else if (submission.kind === 'audio' && submission.audioData) {
            // Convert base64 back to File
            const byteString = atob(submission.audioData.split(',')[1]);
            const mimeString = submission.audioData.split(',')[0].split(':')[1].split(';')[0];
            const ab = new ArrayBuffer(byteString.length);
            const ia = new Uint8Array(ab);
            for (let i = 0; i < byteString.length; i++) {
              ia[i] = byteString.charCodeAt(i);
            }
            const blob = new Blob([ab], { type: mimeString });
            const file = new File([blob], submission.fileName || 'audio.webm', { type: mimeString });
            
            setPendingSubmission({
              kind: 'audio',
              content: file,
              model: submission.model
            });
          }
          
          // Clear from localStorage
          localStorage.removeItem('pendingSubmission');
        }
      } catch (e) {
        console.error('Failed to restore pending submission:', e);
        // Clear invalid data
        localStorage.removeItem('pendingSubmission');
      }
    }
  }, [status]);

  // Listen for overlay events to hide parts of the UI when recording
  useEffect(() => {
    const onOpen = () => setIsOverlayOpen(true);
    const onClose = () => setIsOverlayOpen(false);
    window.addEventListener('overlay-open', onOpen);
    window.addEventListener('overlay-close', onClose);
    return () => {
      window.removeEventListener('overlay-open', onOpen);
      window.removeEventListener('overlay-close', onClose);
    };
  }, []);

  // Fetch tasks from backend
  useEffect(() => {
    const fetchTasks = async () => {
      if (status !== "authenticated" || !(session as any)?.accessToken) {
        return;
      }

      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/tasks/`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${(session as any).accessToken}`,
          },
        });

        if (!response.ok) {
          throw new Error(`API responded with status: ${response.status}`);
        }

        const data: ApiResponse = await response.json();

          if (data.status && data.data.tasks) {
          const mappedTasks: Task[] = data.data.tasks.map((apiTask) => {
            // parse JSON fields safely
            let urgent: string[] = [];
            let nextSteps: { action: string }[] = [];
            let sections: { section_title: string; status: string; content: string }[] = [];
            let keyQuestions: string[] = [];
            try {
              urgent = apiTask.urgent_items ? JSON.parse(apiTask.urgent_items) : [];
            } catch (e) {
              urgent = [];
            }
            try {
              nextSteps = apiTask.next_steps ? JSON.parse(apiTask.next_steps) : [];
            } catch (e) {
              nextSteps = [];
            }
            try {
              sections = apiTask.summary_sections ? JSON.parse(apiTask.summary_sections) : [];
            } catch (e) {
              sections = [];
            }
            try {
              keyQuestions = (apiTask as any).key_questions ? JSON.parse((apiTask as any).key_questions) : [];
            } catch (e) {
              keyQuestions = [];
            }

            return {
              id: apiTask.id,
              originalInput: apiTask.originalInput,
              title: apiTask.title,
              quick_recap: apiTask.quick_recap || "",
              urgent_items: urgent,
              next_steps: nextSteps,
              summary_sections: sections,
              key_questions: keyQuestions,
              status: apiTask.status,
              project: apiTask.project || "Unspecified",
              assignee: apiTask.assignee || "Unassigned",
              createdAt: apiTask.created_at,
              feedback: (apiTask as any).feedback !== undefined ? (apiTask as any).feedback : null,
              model: (apiTask as any).model || "unknown",
            };
          });

          // Sort tasks by createdAt descending (latest first).
          // createdAt may be undefined or not ISO; fall back to epoch 0 for invalid values.
          const sorted = mappedTasks.sort((a, b) => {
            const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
            const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
            return tb - ta;
          });

          setAllTasks(sorted);
        } else {
          toast.error(data.message || "Failed to fetch tasks");
        }
      } catch (error) {
        console.error("Error fetching tasks:", error);
        toast.error("Failed to load tasks. Please try again.");
      }
    };

    fetchTasks();
  }, [status, session]);

  // When the user becomes authenticated and there's a pending submission, process it
  useEffect(() => {
    if (status === 'authenticated' && pendingSubmission && !isLoading) {
      (async () => {
        try {
          if (pendingSubmission.kind === 'text') {
            await processTextSubmission(pendingSubmission.content as string, pendingSubmission.model);
          } else if (pendingSubmission.kind === 'audio') {
            await processAudioSubmission(pendingSubmission.content as File, pendingSubmission.model);
          }
          // Clear the pending submission after processing
          setPendingSubmission(null);
          // Also clear from localStorage if it exists
          try {
            localStorage.removeItem('pendingSubmission');
          } catch (e) {
            console.error('Failed to clear pending submission from localStorage:', e);
          }
        } catch (e) {
          console.error('Error processing pending submission after login:', e);
          // Still clear the pending submission even if processing failed
          setPendingSubmission(null);
          try {
            localStorage.removeItem('pendingSubmission');
          } catch (err) {
            console.error('Failed to clear pending submission from localStorage:', err);
          }
        }
      })();
    }
  }, [status, pendingSubmission]);

  // Process the API response data into a Task object
  const processApiResponse = (data: any): Task => {
    // Accept either TaskAnalysisResponse (with meeting_summary), the newer
    // content_summary, or the older flat fields. Normalize all shapes into
    // the frontend Task shape.
    const contentSummary = data.content_summary || {};
    const meeting = data.meeting_summary || {};

    // Prefer content_summary when present (new canonical format), otherwise fall back to meeting_summary
    const source = Object.keys(contentSummary).length ? contentSummary : meeting;

    // Extract and normalize fields with tolerant parsing
    const quick = source.quick_recap || source.overview || data.quick_recap || "";
    const urgentRaw = source.urgent_items || data.urgent_items || [];
    const nextRaw = source.next_steps || source.action_items || data.next_steps || data.action_items || [];
    const sectionsRaw = source.summary_sections || source.detailed_sections || data.summary_sections || data.detailed_sections || [];
    const keyQuestionsRaw = source.key_questions || data.key_questions || [];

    // Normalizers
    const normalizeArrayField = (val: any) => Array.isArray(val) ? val : (typeof val === 'string' && val.length ? JSON.parse(val) : []);

    const urgent = normalizeArrayField(urgentRaw) as string[];

    // next_steps should be array of { action: string }
    let nextSteps = normalizeArrayField(nextRaw) as any[];
    nextSteps = nextSteps.map((it: any) => {
      if (typeof it === 'string') return { action: it };
      if (it && typeof it === 'object' && it.action) return it;
      // try common alternate keys
      if (it && (it.title || it.name)) return { action: it.title || it.name };
      return { action: String(it) };
    });

    // summary_sections should be array of { section_title, status, content }
    let sections = normalizeArrayField(sectionsRaw) as any[];
    sections = sections.map((s: any, idx: number) => {
      if (!s) return { section_title: `Section ${idx+1}`, status: 'Info', content: '' };
      // If model returned 'details' as an array, join into a readable content string
      if (Array.isArray(s.details)) {
        const joined = s.details.map((d: any) => (typeof d === 'string' ? `• ${d}` : `• ${JSON.stringify(d)}`)).join('\n');
        return { section_title: s.section_title || s.title || `Section ${idx+1}`, status: s.priority || s.status || 'Info', content: joined };
      }
      // If model returned 'content' already, use it
      if (s.content) {
        return { section_title: s.section_title || s.title || `Section ${idx+1}`, status: s.priority || s.status || 'Info', content: s.content };
      }
      // If model returned a plain string for the section, use it as content
      if (typeof s === 'string') {
        return { section_title: `Section ${idx+1}`, status: 'Info', content: s };
      }
      // Last resort: stringify
      return { section_title: s.section_title || s.title || `Section ${idx+1}`, status: s.priority || s.status || 'Info', content: JSON.stringify(s) };
    });

    const keyQuestions = normalizeArrayField(keyQuestionsRaw) as string[];

    return {
      id: Date.now().toString(),
      isLocal: true,
      // Map original_input (snake_case from backend) to originalInput
      originalInput: data.original_input || data.text || data.originalInput || "",
      title: data.title || "Untitled",
      quick_recap: quick,
      urgent_items: urgent,
      next_steps: nextSteps,
      summary_sections: sections,
      key_questions: keyQuestions,
      status: data.status || "In Progress",
      project: data.project || "Unspecified",
      assignee: data.assignee || "Unassigned",
      createdAt: new Date().toISOString(),
      feedback: data.feedback !== undefined ? data.feedback : null,
      model: data.model || "unknown",
    };
  };

  // Update a task and save to backend
  const updateTask = async (updatedTask: Task) => {
    if (!(session as any)?.accessToken) {
      toast.error("Not authenticated");
      throw new Error("Not authenticated");
    }

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/tasks/${updatedTask.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(session as any).accessToken}`,
        },
        body: JSON.stringify({
            originalInput: updatedTask.originalInput,
            title: updatedTask.title,
            quick_recap: updatedTask.quick_recap || "",
            urgent_items: JSON.stringify(updatedTask.urgent_items || []),
            next_steps: JSON.stringify(updatedTask.next_steps || []),
            summary_sections: JSON.stringify(updatedTask.summary_sections || []),
            key_questions: JSON.stringify(updatedTask.key_questions || []),
            status: updatedTask.status,
            project: updatedTask.project,
            assignee: updatedTask.assignee,
            model: updatedTask.model,
            feedback: updatedTask.feedback !== undefined ? updatedTask.feedback : null,
        }),
      });

      if (!response.ok) {
        throw new Error(`API responded with status: ${response.status}`);
      }

      setAllTasks((prev) =>
        prev.map((task) => (task.id === updatedTask.id ? updatedTask : task))
      );
    } catch (error) {
      console.error("Error updating task:", error);
      toast.error("Failed to update task. Please try again.");
      throw error;
    }
  };

  // Handle text submission
  const handleTextSubmit = async (content: string, model: AIModel) => {
    // If not authenticated, queue the submission and redirect/show login
    if (!(session as any)?.accessToken) {
      const submission = { kind: "text" as const, content, model };
      setPendingSubmission(submission);
      
      // Check if mobile device - redirect to mobile signin page
      if (isMobile) {
        // Save to localStorage so it persists across page navigation
        try {
          localStorage.setItem('pendingSubmission', JSON.stringify(submission));
        } catch (e) {
          console.error('Failed to save pending submission:', e);
        }
        router.push('/signin?redirect=' + encodeURIComponent(window.location.pathname));
      } else {
        // Show popup on desktop
        setShowLoginPopup(true);
      }
      return;
    }

    // Otherwise, process immediately
    await processTextSubmission(content, model);
  };
  // Core processor for text submissions (assumes authenticated)
  const processTextSubmission = async (content: string, model: AIModel) => {
    setOriginalInput(content);
    setIsLoading(true);

    // Dispatch event to hide navbar
    window.dispatchEvent(new Event('processing-start'));

    try {
      // Check subscription limits BEFORE processing
      try {
        const limitCheck = await SubscriptionAPI.checkCanCreateTask((session as any).accessToken);
        if (!limitCheck.can_create) {
          // Redirect users to the subscription page when limits are reached
          setSubscriptionData({
            subscription_link: limitCheck.subscription_link || "",
            daily_limit: limitCheck.daily_limit || 10,
            current_count: limitCheck.current_count || 0
          });
          try {
            router.push('/subscription');
          } catch (e) {
            // fallback: set location
            window.location.href = '/subscription';
          }
          setIsLoading(false);
          window.dispatchEvent(new Event('processing-end'));
          return;
        }
      } catch (error) {
        console.error("Error checking task limits:", error);
        // Continue with task creation if limit check fails
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}${model.textEndpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(session as any).accessToken}`,
        },
        body: JSON.stringify({
          text: content,
          save_to_file: true, // Always save directly
        }),
      });

      // Check for validation errors (HTTP 400)
      if (response.status === 400) {
        const errorData = await response.json();
        const errorMsg = errorData.detail || "Invalid input. Please provide more details.";
        setErrorMessage(errorMsg);
        setShowErrorPopup(true);
        setIsLoading(false);
        window.dispatchEvent(new Event('processing-end'));
        setPendingSubmission(null);
        return;
      }

      if (!response.ok) {
        throw new Error(`API responded with status: ${response.status}`);
      }

      const data = await response.json();
      const newTask = processApiResponse(data);

      // Add task to UI immediately with temporary ID
      const tempTask = newTask;
      setAllTasks((prev) => [tempTask, ...prev]);
      setOriginalInput("");

      // Save to backend and update with real ID
      try {
        const saveResponse = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/tasks/add`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${(session as any).accessToken}`,
          },
          body: JSON.stringify({
            originalInput: newTask.originalInput || "",
                // forward raw model output when available so backend can persist it
                originalOutput: data.original_output || data.originalOutput || null,
            title: newTask.title || "",
            quick_recap: newTask.quick_recap || "",
            urgent_items: JSON.stringify(newTask.urgent_items || []),
            next_steps: JSON.stringify(newTask.next_steps || []),
            summary_sections: JSON.stringify(newTask.summary_sections || []),
            key_questions: JSON.stringify(newTask.key_questions || []),
            meeting_summary: {
              quick_recap: newTask.quick_recap || "",
              urgent_items: newTask.urgent_items || [],
              next_steps: newTask.next_steps || [],
              summary_sections: newTask.summary_sections || [],
              key_questions: newTask.key_questions || []
            },
            status: newTask.status || "Todo",
            project: newTask.project || "Unspecified",
            assignee: newTask.assignee || "Unassigned",
            feedback: newTask.feedback !== undefined ? newTask.feedback : null,
            model: newTask.model || "unknown",
          }),
        });

        if (!saveResponse.ok) {
          const errorData = await saveResponse.json();

          // Check if this is a subscription limit error
          if (saveResponse.status === 429 && errorData.data) {
            setSubscriptionData({
              subscription_link: errorData.data.subscription_link || "",
              daily_limit: errorData.data.daily_limit || 10,
              current_count: errorData.data.current_count || 0
            });
            try {
              router.push('/subscription');
            } catch (e) {
              window.location.href = '/subscription';
            }

            // Remove the temporary task from UI
            setAllTasks((prev) => prev.filter((task) => task.id !== tempTask.id));
            return;
          }
          throw new Error(`Failed to save task: ${saveResponse.status}`);
        }

        const saveData = await saveResponse.json();
        if (saveData.data && saveData.data.task && saveData.data.task.id) {
          // Update the task with the real ID from backend and mark it persisted
          const updatedTask = { ...tempTask, id: saveData.data.task.id, isLocal: false };
          setAllTasks((prev) =>
            prev.map((task) => (task.id === tempTask.id ? updatedTask : task))
          );

          // Navigate to the task details after successful save
          try {
            router.push(`/tasks/${saveData.data.task.id}`);
          } catch (e) {
            // ignore navigation errors
          }
        }

        // success: task created (no toast shown per UX request)
      } catch (saveError) {
        console.error("Error saving task to backend:", saveError);
        // Remove the temporary task from UI on error
        setAllTasks((prev) => prev.filter((task) => task.id !== tempTask.id));
        toast.error("Failed to save task. Please try again.");
      }
    } catch (error) {
      console.error("Error analyzing text:", error);
      toast.error("Failed to analyze text. Please try again.");
    } finally {
      setIsLoading(false);
      window.dispatchEvent(new Event('processing-end'));
      // Clear any pending submission once processed
      setPendingSubmission(null);
    }
  };

  // Handle audio file submission
  const handleAudioSubmit = async (file: File, model: AIModel) => {
    // If not authenticated, queue the audio file and prompt login
    if (!(session as any)?.accessToken) {
      const submission = { kind: "audio" as const, content: file, model };
      setPendingSubmission(submission);
      
      // Check if mobile device - redirect to mobile signin page
      if (isMobile) {
        // Convert audio file to base64 so it can be persisted to localStorage
        try {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64data = reader.result as string;
            const storageData = {
              kind: 'audio',
              audioData: base64data,
              fileName: file.name,
              model: model
            };
            localStorage.setItem('pendingSubmission', JSON.stringify(storageData));
          };
          reader.readAsDataURL(file);
        } catch (e) {
          console.error('Failed to save audio file:', e);
          toast.error("Failed to save audio. Please try again after sign-in.");
        }
        router.push('/signin?redirect=' + encodeURIComponent(window.location.pathname));
      } else {
        // Show popup on desktop (file stays in memory)
        setShowLoginPopup(true);
      }
      return;
    }

    // Otherwise process immediately
    await processAudioSubmission(file, model);
  };

  // Core processor for audio submissions (assumes authenticated)
  const processAudioSubmission = async (file: File, model: AIModel) => {
    setIsLoading(true);

    // Dispatch event to hide navbar
    window.dispatchEvent(new Event('processing-start'));

    try {
      // Check subscription limits BEFORE processing
      try {
        const limitCheck = await SubscriptionAPI.checkCanCreateTask((session as any).accessToken);
        if (!limitCheck.can_create) {
          // Redirect to subscription page when user reached audio limits
          setSubscriptionData({
            subscription_link: limitCheck.subscription_link || "",
            daily_limit: limitCheck.daily_limit || 10,
            current_count: limitCheck.current_count || 0
          });
          try {
            router.push('/subscription');
          } catch (e) {
            window.location.href = '/subscription';
          }
          setIsLoading(false);
          window.dispatchEvent(new Event('processing-end'));
          return;
        }
      } catch (error) {
        console.error("Error checking task limits:", error);
        // Continue with task creation if limit check fails
      }

      // Debug: log file metadata so we can correlate client-side file info with server logs
      try {
        console.log("Uploading audio file:", {
          name: file.name,
          type: file.type,
          size: file.size,
        });
      } catch (e) {
        // ignore console failures
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("save_to_file", "true"); // Always save directly

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}${model.audioEndpoint}`, {
        method: "POST",
        body: formData,
      });

      // Check for validation errors (HTTP 400)
      if (response.status === 400) {
        const errorData = await response.json();
        const errorMsg = errorData.detail || "Invalid input. Please provide more details.";
        setErrorMessage(errorMsg);
        setShowErrorPopup(true);
        setIsLoading(false);
        window.dispatchEvent(new Event('processing-end'));
        setPendingSubmission(null);
        return;
      }

      if (!response.ok) {
        // Capture response details (raw text and parsed JSON when possible)
        let rawText: string | null = null;
        let parsed: any = null;
        try {
          rawText = await response.text();
          try {
            parsed = rawText ? JSON.parse(rawText) : null;
          } catch (e) {
            parsed = null;
          }
        } catch (e) {
          rawText = `<unreadable response: ${e?.message || e}>`;
        }

        const headersObj = Object.fromEntries(response.headers ? response.headers.entries() : []);
        console.error("Audio upload failed", { status: response.status, type: response.type, headers: headersObj, parsed, rawText });

        // Throw an informative error containing status and raw response text (if available)
        const bodyForMessage = rawText || (parsed ? JSON.stringify(parsed) : '<no body>');
        throw new Error(`API responded with status: ${response.status} - ${bodyForMessage}`);
      }

      const data = await response.json();
      const newTask = processApiResponse(data);

      if (data.text) {
        setOriginalInput(data.text);
      }

      // Add task to UI immediately with temporary ID
      const tempTask = newTask;
      setAllTasks((prev) => [tempTask, ...prev]);
      setOriginalInput("");
      
      // Save to backend and update with real ID
      try {
        const saveResponse = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/tasks/add`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${(session as any).accessToken}`,
          },
          body: JSON.stringify({
                originalInput: tempTask.originalInput || "",
                // include original model output when available (use the analysis response `data`)
                originalOutput: data?.original_output || data?.originalOutput || null,
            title: newTask.title || "",
            quick_recap: newTask.quick_recap || "",
            urgent_items: JSON.stringify(newTask.urgent_items || []),
            next_steps: JSON.stringify(newTask.next_steps || []),
            summary_sections: JSON.stringify(newTask.summary_sections || []),
            key_questions: JSON.stringify(newTask.key_questions || []),
            meeting_summary: {
              quick_recap: newTask.quick_recap || "",
              urgent_items: newTask.urgent_items || [],
              next_steps: newTask.next_steps || [],
              summary_sections: newTask.summary_sections || [],
              key_questions: newTask.key_questions || []
            },
            status: newTask.status || "Todo",
            project: newTask.project || "Unspecified",
            assignee: newTask.assignee || "Unassigned",
            feedback: newTask.feedback !== undefined ? newTask.feedback : null,
            model: newTask.model || "unknown",
          }),
        });

          if (!saveResponse.ok) {
          const errorData = await saveResponse.json();
          
          // Check if this is a subscription limit error
          if (saveResponse.status === 429 && errorData.data) {
            setSubscriptionData({
              subscription_link: errorData.data.subscription_link || "",
              daily_limit: errorData.data.daily_limit || 10,
              current_count: errorData.data.current_count || 0
            });
            try {
              router.push('/subscription');
            } catch (e) {
              window.location.href = '/subscription';
            }
            
            // Remove the temporary task from UI
            setAllTasks((prev) => prev.filter((task) => task.id !== tempTask.id));
            return;
          }
          throw new Error(`Failed to save task: ${saveResponse.status}`);
        }

        const saveData = await saveResponse.json();
        if (saveData.data && saveData.data.task && saveData.data.task.id) {
          // Update the task with the real ID from backend and mark it as persisted
          const updatedTask = { ...tempTask, id: saveData.data.task.id, isLocal: false };
          setAllTasks((prev) =>
            prev.map((task) => (task.id === tempTask.id ? updatedTask : task))
          );

          // Navigate to the task details after successful save
          try {
            router.push(`/tasks/${saveData.data.task.id}`);
          } catch (e) {
            // ignore navigation errors
          }
        }

        // success: task created (no toast shown per UX request)
      } catch (saveError) {
        console.error("Error saving task to backend:", saveError);
        // Remove the temporary task from UI on error
        setAllTasks((prev) => prev.filter((task) => task.id !== tempTask.id));
        toast.error("Failed to save task. Please try again.");
      }
    } catch (error) {
      console.error("Error analyzing audio:", error);
      toast.error("Failed to analyze audio. Please try again.");
    } finally {
      setIsLoading(false);
      window.dispatchEvent(new Event('processing-end'));
      setPendingSubmission(null);
    }
  };

  // Handle saving the edited task
  const handleSaveTask = async (updatedTask: Task) => {
    if (!(session as any)?.accessToken) {
      toast.error("Not authenticated");
      return;
    }

    setIsSavingTask(true);
      try {
        // Check subscription limits before saving
        try {
  const limitCheck = await SubscriptionAPI.checkCanCreateTask((session as any).accessToken);
        if (!limitCheck.can_create) {
          setSubscriptionData({
            subscription_link: limitCheck.subscription_link || "",
            daily_limit: limitCheck.daily_limit || 10,
            current_count: limitCheck.current_count || 0
          });
          try {
            router.push('/subscription');
          } catch (e) {
            window.location.href = '/subscription';
          }
          return;
        }
      } catch (error) {
        console.error("Error checking task limits:", error);
        // Continue with task creation if limit check fails
      }

      // The backend uses createdAt and meeting-summary fields; there is no legacy `time` field.

      const payload = {
        originalInput: updatedTask.originalInput || "",
        title: updatedTask.title || "",
        quick_recap: updatedTask.quick_recap || "",
        urgent_items: JSON.stringify(updatedTask.urgent_items || []),
        next_steps: JSON.stringify(updatedTask.next_steps || []),
        summary_sections: JSON.stringify(updatedTask.summary_sections || []),
        key_questions: JSON.stringify(updatedTask.key_questions || []),
        meeting_summary: {
          quick_recap: updatedTask.quick_recap || "",
          urgent_items: updatedTask.urgent_items || [],
          next_steps: updatedTask.next_steps || [],
          summary_sections: updatedTask.summary_sections || [],
          key_questions: updatedTask.key_questions || []
        },
        status: updatedTask.status || "Todo",
        project: updatedTask.project || "Unspecified",
        assignee: updatedTask.assignee || "Unassigned",
        feedback: updatedTask.feedback !== undefined ? updatedTask.feedback : null,
        model: updatedTask.model || "unknown",
      };

      console.log("Saving task payload:", payload);

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/tasks/add`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(session as any).accessToken}`,
        },
        body: JSON.stringify(payload),
      });

        if (!response.ok) {
        const errorData = await response.json();
        
        // Check if this is a subscription limit error
        if (response.status === 429 && errorData.data) {
          setSubscriptionData({
            subscription_link: errorData.data.subscription_link || "",
            daily_limit: errorData.data.daily_limit || 10,
            current_count: errorData.data.current_count || 0
          });
          try {
            router.push('/subscription');
          } catch (e) {
            window.location.href = '/subscription';
          }
          return;
        }
        
        console.error("Error response:", errorData);
        throw new Error(`API responded with status: ${response.status}`);
      }

      const saveData = await response.json();
      let finalTask = updatedTask;
      
      // Update with real ID from backend if available
      if (saveData.data && saveData.data.task && saveData.data.task.id) {
        finalTask = { ...updatedTask, id: saveData.data.task.id };
      }

      setAllTasks((prev) => [finalTask, ...prev]);
      setIsEditDialogOpen(false);
      setEditTask(null);
    } catch (error) {
      console.error("Error saving task:", error);
      toast.error("Failed to save task. Please try again.");
    } finally {
      setIsSavingTask(false);
    }
  };

  return (
    <>
      {/* Processing Popup */}
      <ProcessingPopup isOpen={isLoading} />
      
      <main className="h-screen flex flex-col text-gray-100 px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8 login-hero bg-gradient-to-b from-blue-900 via-blue-800 to-neutral-900 overflow-x-hidden max-w-full">
  {/* Header area (does not scroll) */}
  <div className="flex-none w-full" style={{ display: isLoading || isOverlayOpen ? 'none' : 'block' }}>
          <div className="max-w-3xl mx-auto pt-8 sm:pt-24 md:pt-28 pb-3 sm:pb-6 w-full">
            <div className="text-center mb-6 sm:mb-8 md:mb-10">
            {/* Large date with ordinal suffix - only show for authenticated users on non-mobile view */}
            {status === 'authenticated' && !isMobile && (() => {
              const now = new Date();
              const month = now.toLocaleString(undefined, { month: 'short' });
              const day = now.getDate();
              const getOrd = (n: number) => {
                const v = n % 100;
                if (v >= 11 && v <= 13) return 'th';
                switch (n % 10) {
                  case 1:
                    return 'st';
                  case 2:
                    return 'nd';
                  case 3:
                    return 'rd';
                  default:
                    return 'th';
                }
              };
              const ord = getOrd(day);
              return (
                <>
                  <h1 className="hero-date">{`${month} ${day}${ord}`}</h1>
                </>
              );
            })()}
          </div>

          </div>
        </div>

  {/* Cards area (scrollable) */}
  <div className="flex-1 overflow-y-auto scrollbar-hide w-full" style={{ display: isLoading || isOverlayOpen ? 'none' : 'block' }}>
          <div className="max-w-3xl mx-auto px-2 sm:px-3 pb-32 sm:pb-40 md:pb-44 w-full">
            <div className="space-y-4 sm:space-y-6 w-full">
              {/* Skeleton card removed — no background "wait outside" placeholder */}
              {/* On mobile we want the large hero date to scroll with the cards */}
              {status === 'authenticated' && isMobile && (() => {
                const now = new Date();
                const month = now.toLocaleString(undefined, { month: 'short' });
                const day = now.getDate();
                const getOrd = (n: number) => {
                  const v = n % 100;
                  if (v >= 11 && v <= 13) return 'th';
                  switch (n % 10) {
                    case 1:
                      return 'st';
                    case 2:
                      return 'nd';
                    case 3:
                      return 'rd';
                    default:
                      return 'th';
                  }
                };
                const ord = getOrd(day);
                return (
                  <div className="text-center mb-4 sm:mb-6">
                    <h1 className="hero-date hero-date--stacked" aria-label={`${month} ${day}${ord}`}>
                      <span className="hero-month">{month}</span>
                      <span className="hero-day">{`${day}${ord}`}</span>
                    </h1>
                  </div>
                );
              })()}

              <CardGrid
                tasks={allTasks}
                onTaskSelect={(task: Task) => {
                  // If task is local (not yet persisted), prevent navigation and inform the user
                  if ((task as any).isLocal) {
                    toast.error("This task is still saving. Please wait a moment and try again.");
                    return;
                  }

                  // Navigate to the dedicated task detail page instead of opening the modal
                  try {
                    router.push(`/tasks/${task.id}`);
                  } catch (e) {
                    // Fallback to full page navigation if router fails
                    window.location.href = `/tasks/${task.id}`;
                  }
                }}
              />
            </div>
          </div>
        </div>

        {/* Chat / submit bar (fixed at bottom) */}
        <ChatBar
          onSubmitText={handleTextSubmit}
          onAudioFile={handleAudioSubmit}
          isProcessing={isLoading}
          hide={isLoading || isOverlayOpen}
        />

        {editTask && (
          <TaskEditCard
            task={editTask}
            originalInput={originalInput}
            isOpen={isEditDialogOpen}
            onClose={() => {
              setIsEditDialogOpen(false);
              setEditTask(null);
              setOriginalInput("");
            }}
            onSave={handleSaveTask}
            isLoading={isSavingTask}
          />
        )}
        {selectedTask && (
          <TaskPopup
            task={selectedTask}
            isOpen={isTaskPopupOpen}
            onClose={() => setIsTaskPopupOpen(false)}
            onUpdateTask={updateTask}
          />
        )}
        
        {/* Subscription prompt modal removed — users are redirected to /subscription when limits are hit */}

        {/* Login Popup */}
        <LoginPopup
          isOpen={showLoginPopup}
          onClose={() => setShowLoginPopup(false)}
          onSuccess={() => {
            // Close the popup; pending submission (if any) will be processed
            // when `status` becomes 'authenticated' (see effect above).
            setShowLoginPopup(false);
            
            // Check for post-login redirect target
            try {
              const redirectTo = sessionStorage.getItem('postLoginRedirect');
              if (redirectTo) {
                sessionStorage.removeItem('postLoginRedirect');
                router.push(redirectTo);
              }
            } catch (e) {
              console.error('Failed to handle post-login redirect:', e);
            }
          }}
        />

        {/* Error Popup */}
        <ErrorPopup
          isOpen={showErrorPopup}
          onClose={() => setShowErrorPopup(false)}
          message={errorMessage}
        />
      </main>
    </>
  );
}