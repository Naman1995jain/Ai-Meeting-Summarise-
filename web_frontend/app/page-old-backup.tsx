"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { Mic, ArrowUp, ChevronDown } from "lucide-react";
import SubscriptionPrompt from "./components/subscription-prompt";
import LoginPopup from "./components/login-popup";
import LoadingPopup from "./components/loading-popup";
import { Task } from "./lib/utils";
import { AIModel, aiModels } from "./lib/aimodels";
import { SubscriptionAPI } from "./lib/subscriptionUtils";
import { toast } from "react-hot-toast";
import AudioInput from "./components/audioinput";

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
  
  // Hero page state
  const [heroInput, setHeroInput] = useState<string>("");
  const [selectedHeroModel, setSelectedHeroModel] = useState<AIModel>(aiModels[0]);
  const [isHeroModelDropdownOpen, setIsHeroModelDropdownOpen] = useState(false);
  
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

  // Load settings from localStorage
  useEffect(() => {
    const savedSettings = localStorage.getItem("dotAppSettings");
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      setConfirmBeforeSave(settings.confirmBeforeSave);
    }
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

            return {
              id: apiTask.id,
              originalInput: apiTask.originalInput,
              title: apiTask.title,
              quick_recap: apiTask.quick_recap || "",
              urgent_items: urgent,
              next_steps: nextSteps,
              summary_sections: sections,
              status: apiTask.status,
              project: apiTask.project || "Unspecified",
              assignee: apiTask.assignee || "Unassigned",
              createdAt: apiTask.created_at,
              feedback: (apiTask as any).feedback || 0,
              model: (apiTask as any).model || "unknown",
            };
          });

          setAllTasks(mappedTasks);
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

  // Process the API response data into a Task object
  const processApiResponse = (data: any): Task => {
    // Accept either TaskAnalysisResponse (with meeting_summary) or the older flat fields
    const meeting = data.meeting_summary || {};
    const quick = meeting.quick_recap || data.quick_recap || "";
    const urgent = meeting.urgent_items || data.urgent_items || [];
    const next = meeting.next_steps || data.next_steps || [];
    const sections = meeting.summary_sections || data.summary_sections || [];

    return {
      id: Date.now().toString(),
      // Fix: Map original_input (snake_case from backend) to originalInput
      originalInput: data.original_input || data.text || data.originalInput || "",
      title: data.title || "Untitled",
      quick_recap: quick,
      urgent_items: Array.isArray(urgent) ? urgent : (typeof urgent === 'string' ? JSON.parse(urgent) : []),
      next_steps: Array.isArray(next) ? next : (typeof next === 'string' ? JSON.parse(next) : []),
      summary_sections: Array.isArray(sections) ? sections : (typeof sections === 'string' ? JSON.parse(sections) : []),
      status: data.status || "In Progress",
      project: data.project || "Unspecified",
      assignee: data.assignee || "Unassigned",
      createdAt: new Date().toISOString(),
      feedback: data.feedback || 0,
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
            status: updatedTask.status,
            project: updatedTask.project,
            assignee: updatedTask.assignee,
            model: updatedTask.model,
            feedback: updatedTask.feedback || 0,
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
    if (!(session as any)?.accessToken) {
      setShowLoginPopup(true);
      return;
    }

    setOriginalInput(content);
    setIsLoading(true);
    
    try {
      // Check if we're saving and if user can create task
      if (!confirmBeforeSave) {
        try {
          const limitCheck = await SubscriptionAPI.checkCanCreateTask((session as any).accessToken);
          if (!limitCheck.can_create) {
            setSubscriptionData({
              subscription_link: limitCheck.subscription_link || "",
              daily_limit: limitCheck.daily_limit || 10,
              current_count: limitCheck.current_count || 0
            });
            setShowSubscriptionPrompt(true);
            return;
          }
        } catch (error) {
          console.error("Error checking task limits:", error);
          // Continue with task creation if limit check fails
        }
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}${model.textEndpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(session as any).accessToken}`,
        },
        body: JSON.stringify({
          text: content,
          save_to_file: !confirmBeforeSave,
        }),
      });

      if (!response.ok) {
        throw new Error(`API responded with status: ${response.status}`);
      }

      const data = await response.json();
      const newTask = processApiResponse(data);

      if (confirmBeforeSave) {
        setEditTask(newTask);
        setIsEditDialogOpen(true);
      } else {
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
              title: newTask.title || "",
              quick_recap: newTask.quick_recap || "",
              urgent_items: JSON.stringify(newTask.urgent_items || []),
              next_steps: JSON.stringify(newTask.next_steps || []),
              summary_sections: JSON.stringify(newTask.summary_sections || []),
              // Also include the nested meeting_summary for compatibility with endpoints
              meeting_summary: {
                quick_recap: newTask.quick_recap || "",
                urgent_items: newTask.urgent_items || [],
                next_steps: newTask.next_steps || [],
                summary_sections: newTask.summary_sections || []
              },
              status: newTask.status || "Todo",
              project: newTask.project || "Unspecified",
              assignee: newTask.assignee || "Unassigned",
              feedback: newTask.feedback || 0,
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
              setShowSubscriptionPrompt(true);
              
              // Remove the temporary task from UI
              setAllTasks((prev) => prev.filter((task) => task.id !== tempTask.id));
              return;
            }
            throw new Error(`Failed to save task: ${saveResponse.status}`);
          }

          const saveData = await saveResponse.json();
          if (saveData.data && saveData.data.task && saveData.data.task.id) {
            // Update the task with the real ID from backend
            const updatedTask = { ...tempTask, id: saveData.data.task.id };
            setAllTasks((prev) =>
              prev.map((task) => (task.id === tempTask.id ? updatedTask : task))
            );
          }
        } catch (saveError) {
          console.error("Error saving task to backend:", saveError);
          // Remove the temporary task from UI on error
          setAllTasks((prev) => prev.filter((task) => task.id !== tempTask.id));
          toast.error("Failed to save task. Please try again.");
        }
      }
    } catch (error) {
      console.error("Error analyzing text:", error);
      toast.error("Failed to analyze text. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle audio file submission
  const handleAudioSubmit = async (file: File, model: AIModel) => {
    if (!(session as any)?.accessToken) {
      setShowLoginPopup(true);
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("save_to_file", (!confirmBeforeSave).toString());

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}${model.audioEndpoint}`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`API responded with status: ${response.status}`);
      }

      const data = await response.json();
      const newTask = processApiResponse(data);

      if (data.text) {
        setOriginalInput(data.text);
      }

      if (confirmBeforeSave) {
        setEditTask(newTask);
        setIsEditDialogOpen(true);
      } else {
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
              title: newTask.title || "",
              quick_recap: newTask.quick_recap || "",
              urgent_items: JSON.stringify(newTask.urgent_items || []),
              next_steps: JSON.stringify(newTask.next_steps || []),
              summary_sections: JSON.stringify(newTask.summary_sections || []),
              meeting_summary: {
                quick_recap: newTask.quick_recap || "",
                urgent_items: newTask.urgent_items || [],
                next_steps: newTask.next_steps || [],
                summary_sections: newTask.summary_sections || []
              },
              status: newTask.status || "Todo",
              project: newTask.project || "Unspecified",
              assignee: newTask.assignee || "Unassigned",
              feedback: newTask.feedback || 0,
              model: newTask.model || "unknown",
            }),
          });

          if (saveResponse.ok) {
            const saveData = await saveResponse.json();
            if (saveData.data && saveData.data.task && saveData.data.task.id) {
              // Update the task with the real ID from backend
              const updatedTask = { ...tempTask, id: saveData.data.task.id };
              setAllTasks((prev) =>
                prev.map((task) => (task.id === tempTask.id ? updatedTask : task))
              );
            }
          }
        } catch (saveError) {
          console.error("Error saving task to backend:", saveError);
        }
      }
    } catch (error) {
      console.error("Error analyzing audio:", error);
      toast.error("Failed to analyze audio. Please try again.");
    } finally {
      setIsLoading(false);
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
          setShowSubscriptionPrompt(true);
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
        meeting_summary: {
          quick_recap: updatedTask.quick_recap || "",
          urgent_items: updatedTask.urgent_items || [],
          next_steps: updatedTask.next_steps || [],
          summary_sections: updatedTask.summary_sections || []
        },
        status: updatedTask.status || "Todo",
        project: updatedTask.project || "Unspecified",
        assignee: updatedTask.assignee || "Unassigned",
        feedback: updatedTask.feedback || 0,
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
          setShowSubscriptionPrompt(true);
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

  // Handle hero input submission
  const handleHeroSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heroInput.trim()) return;

    // Show login popup if not authenticated
    if (status !== "authenticated") {
      setShowLoginPopup(true);
      return;
    }

    // Process with the selected model
    await handleTextSubmit(heroInput, selectedHeroModel);
    setHeroInput("");
  };

  // Render hero landing page for unauthenticated users
  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center login-hero">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto"></div>
        </div>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <>
        {isLoading && <LoadingPopup />}
        <main className={`login-hero ${isLoading ? 'navbar-hidden' : ''}`}>
          <div className="hero-container">
            <h1 className="hero-title">Get to the point, faster.</h1>
            <p className="hero-subtitle">
              Summarize anything with text or voice. Smart, simple, and always private.
            </p>

            {/* Microphone button */}
            <button className="hero-mic-button">
              <Mic className="w-6 h-6 text-white" />
            </button>

            {/* Input form */}
            <form onSubmit={handleHeroSubmit} className="hero-input-container">
              <input
                type="text"
                className="hero-input"
                placeholder="Start by writing or pasting your content..."
                value={heroInput}
                onChange={(e) => setHeroInput(e.target.value)}
                disabled={isLoading}
              />
              <button 
                type="submit" 
                className="hero-submit-button"
                disabled={isLoading || !heroInput.trim()}
              >
                <ArrowUp />
              </button>
            </form>

            {/* Model selector dropdown */}
            <div className="mt-6 relative">
              <button
                onClick={() => setIsHeroModelDropdownOpen(!isHeroModelDropdownOpen)}
                className="flex items-center gap-2 bg-[#1A1A1A] bg-opacity-60 backdrop-blur-md border border-gray-700 rounded-lg px-4 py-2 text-gray-100 hover:bg-opacity-80 transition-all"
              >
                <img
                  src={selectedHeroModel.logoUrl}
                  alt={`${selectedHeroModel.name} logo`}
                  className="w-5 h-5 object-contain"
                />
                <span className="mr-1">{selectedHeroModel.name}</span>
                <ChevronDown className="w-4 h-4 text-gray-400" />
              </button>

              {isHeroModelDropdownOpen && (
                <div className="absolute top-full mt-2 left-1/2 transform -translate-x-1/2 w-56 bg-[#1A1A1A] bg-opacity-90 backdrop-blur-md border border-gray-700 rounded-lg shadow-lg z-50 max-h-56 overflow-auto">
                  {aiModels.map((model) => (
                    <div
                      key={model.name}
                      onClick={() => {
                        setSelectedHeroModel(model);
                        setIsHeroModelDropdownOpen(false);
                      }}
                      className={`flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-[#2A2A2A] transition-colors ${
                        model.name === selectedHeroModel.name ? 'bg-[#2A2A2A]' : ''
                      }`}
                    >
                      <img
                        src={model.logoUrl}
                        alt={`${model.name} logo`}
                        className="w-5 h-5 object-contain"
                      />
                      <span className="flex-1">{model.name}</span>
                      {model.name === selectedHeroModel.name && (
                        <span className="text-xs text-gray-400">✓</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Login Popup */}
          <LoginPopup
            isOpen={showLoginPopup}
            onClose={() => setShowLoginPopup(false)}
            onSuccess={() => {
              window.location.reload();
            }}
          />
        </main>
      </>
    );
  }

  return (
    <>
      {isLoading && <LoadingPopup />}
  <main className={`min-h-screen text-gray-100 p-4 md:p-8 login-hero ${isLoading ? 'navbar-hidden' : ''}`}>
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8">
              <InputForm
                onSubmit={handleTextSubmit}
                onAudioSubmit={handleAudioSubmit}
                isLoading={isLoading}
              />
              <CardGrid
                tasks={allTasks}
                onTaskSelect={(task: Task) => {
                  setSelectedTask(task);
                  setIsTaskPopupOpen(true);
                }}
                
              />
            </div>

              <div className="lg:col-span-4">
              {selectedTask ? (
                <div className="sticky top-8">
                  <CardDetail task={selectedTask} onUpdateTask={updateTask} />
                </div>
              ) : (
                <div className="h-80 border border-gray-800 rounded-xl flex items-center justify-center">
                  <p className="text-gray-500 text-center px-6">
                    Select a task to view its details
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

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
        
        {/* Subscription Prompt */}
        <SubscriptionPrompt
          isOpen={showSubscriptionPrompt}
          onClose={() => setShowSubscriptionPrompt(false)}
          currentCount={subscriptionData.current_count}
          dailyLimit={subscriptionData.daily_limit}
          paymentLink={subscriptionData.subscription_link}
        />

        {/* Login Popup */}
        <LoginPopup
          isOpen={showLoginPopup}
          onClose={() => setShowLoginPopup(false)}
          onSuccess={() => {
            // Refresh the page to load user's tasks
            window.location.reload();
          }}
        />
      </main>
    </>
  );
}