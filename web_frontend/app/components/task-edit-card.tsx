"use client";

import { useState, useEffect } from "react";
import { Task } from "@/app/lib/utils";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Loader2, Check, X, ThumbsUp, ThumbsDown } from "lucide-react";

interface TaskEditCardProps {
  task: Task;
  originalInput?: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedTask: Task) => void;
  isLoading?: boolean;
}

export default function TaskEditCard({ task, isOpen, onClose, onSave, originalInput = "", isLoading = false }: TaskEditCardProps) {
  const [editedTask, setEditedTask] = useState<Task>({ ...task, feedback: task.feedback ?? null });
  const [projects, setProjects] = useState<{ name: string, value: string }[]>([]);
  const [inputText, setInputText] = useState<string>(originalInput);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [customProject, setCustomProject] = useState("");
  const [showCustomProject, setShowCustomProject] = useState(false);
  // Local helpers for new meeting-summary fields
  const [summaryText, setSummaryText] = useState<string>("");
  const [actionItemsText, setActionItemsText] = useState<string>("");

  // Fetch projects when the component mounts
  useEffect(() => {
    if (isOpen) {
      fetchProjects();
    }
  }, [isOpen]);

  // Reset form when task changes
  useEffect(() => {
    setEditedTask({ ...task, feedback: task.feedback ?? null });
    setInputText(originalInput);
    setCustomProject("");
    setShowCustomProject(false);
    // Populate summary and action items from new fields if present
    const firstSection = (task.summary_sections && task.summary_sections.length > 0) ? task.summary_sections[0].content : "";
    setSummaryText(firstSection || "");
    setActionItemsText((task.next_steps || []).map((s) => s.action).join(", "));
  }, [task, originalInput]);

  const fetchProjects = async () => {
    setIsLoadingProjects(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/`);
      if (response.ok) {
        const data = await response.json();
        setProjects(data.projects);

        // Check if current project exists in the list
        const projectExists = data.projects.some((p: { name: string }) =>
          p.name.toLowerCase() === task.project.toLowerCase()
        );

        if (!projectExists && task.project !== 'Unspecified') {
          setProjects([...data.projects, { name: task.project, value: task.project }]);
        }
      }
    } catch (error) {
      console.error("Failed to fetch projects", error);
    } finally {
      setIsLoadingProjects(false);
    }
  };

  const handleChange = (field: keyof Task, value: any) => {
    setEditedTask(prev => ({ ...prev, [field]: value } as Task));
  };

  const handleProjectChange = (value: string) => {
    if (value === "new") {
      setShowCustomProject(true);
    } else {
      setShowCustomProject(false);
      handleChange("project", value);
    }
  };

  const handleFeedback = (value: number) => {
    handleChange("feedback", value);
  };

  const handleSubmit = () => {
    // Assemble meeting-summary fields before saving
    const nextStepsArray = actionItemsText
      ? actionItemsText.split(",").map(item => ({ action: item.trim() })).filter(a => a.action)
      : (editedTask.next_steps || []);

    // If user edited the summaryText, update the first section's content while preserving other sections
    const summarySectionsArray = (() => {
      if (summaryText) {
        if (editedTask.summary_sections && editedTask.summary_sections.length > 0) {
          return editedTask.summary_sections.map((s, idx) =>
            idx === 0 ? { ...s, content: summaryText } : s
          );
        }

        // No existing sections: create a single one
        return [{ section_title: "", status: editedTask.status || "", content: summaryText }];
      }

      return editedTask.summary_sections || [];
    })();

    const merged = {
      ...editedTask,
      next_steps: nextStepsArray,
      summary_sections: summarySectionsArray,
      quick_recap: editedTask.quick_recap || "",
    } as Task;

    // If using custom project, update the project field
    if (showCustomProject && customProject.trim()) {
      merged.project = customProject.trim();
    }

    onSave(merged);
  };

  // Format time for datetime-local input (YYYY-MM-DDTHH:MM)
  const formatDateTimeLocal = (time: string): string => {
    if (!time) return "";
    const date = new Date(time);
    if (isNaN(date.getTime())) return "";
    return date.toISOString().slice(0, 16); // e.g., "2025-05-14T12:30"
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#232424] text-gray-100 border-gray-800 max-w-5xl max-h-screen overflow-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold font-roboto-serif">Confirm Task Details</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          {/* Input text area for re-analysis */}
          <div className="grid gap-2">
            <Label htmlFor="inputText">Input Text</Label>
            <div
              id="inputText"
              className="bg-[#1A1A1A] border border-gray-800 rounded px-3 py-2 text-sm text-white flex-grow"
            >
              {editedTask.originalInput || "No input text"}
            </div>
          </div>
        </div>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={editedTask.title}
              onChange={(e) => handleChange("title", e.target.value)}
              className="bg-[#1A1A1A] border-gray-800"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Assigned To field removed per request
            <div className="grid gap-2">
                <Label htmlFor="assignee">Assigned To</Label>
                <Input
                  id="assignee"
                  value={editedTask.assignee}
                  onChange={(e) => handleChange("assignee", e.target.value)}
                  className="bg-[#1A1A1A] border-gray-800"
                />
              </div>
            */}

            <div className="grid gap-2">
              <Label htmlFor="time">Time/Duration</Label>
                <Input
                  id="time"
                  type="datetime-local"
                  value={formatDateTimeLocal(editedTask.createdAt)}
                  onChange={(e) => handleChange("createdAt", e.target.value)}
                  className="bg-[#1A1A1A] border-gray-800"
                />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Project field removed per request
            <div className="grid gap-2">
              <Label htmlFor="project">Project</Label>
              {isLoadingProjects ? (
                <div className="flex items-center justify-center h-10 bg-[#1A1A1A] border border-gray-800 rounded-md">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
              ) : (
                <Select
                  value={showCustomProject ? "new" : editedTask.project}
                  onValueChange={handleProjectChange}
                >
                  <SelectTrigger className="bg-[#1A1A1A] border-gray-800">
                    <SelectValue placeholder="Select project" />
                  </SelectTrigger>
                  <SelectContent className="bg-[#1A1A1A] border-gray-800 text-gray-100">
                    {projects.map((project) => (
                      <SelectItem key={project.value} value={project.value}>
                        {project.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="new">+ Add New Project</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
            */}

            <div className="grid gap-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={editedTask.status}
                onValueChange={(value) => handleChange("status", value)}
              >
                <SelectTrigger className="bg-[#1A1A1A] border-gray-800">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent className="bg-[#1A1A1A] border-gray-800 text-gray-100">
                  <SelectItem value="Todo">To-do</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Completed">Completed</SelectItem>
                  <SelectItem value="Blocked">Blocked</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {showCustomProject && (
            <div className="grid gap-2">
              <Label htmlFor="customProject">New Project Name</Label>
              <Input
                id="customProject"
                value={customProject}
                onChange={(e) => setCustomProject(e.target.value)}
                className="bg-[#1A1A1A] border-gray-800"
                placeholder="Enter new project name"
              />
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="tasks">Task Description</Label>
            <Textarea
              id="tasks"
              value={editedTask.quick_recap || ""}
              onChange={(e) => handleChange("quick_recap", e.target.value)}
              className="bg-[#1A1A1A] border-gray-800"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="summary">Summary</Label>
            <Textarea
              id="summary"
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              className="bg-[#1A1A1A] border-gray-800"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="actionItems">Action Items (comma separated)</Label>
            <Textarea
              id="actionItems"
              value={actionItemsText}
              onChange={(e) => setActionItemsText(e.target.value)}
              className="bg-[#1A1A1A] border-gray-800"
              placeholder="Item 1, Item 2, Item 3"
            />
          </div>
        </div>

        <DialogFooter className="flex gap-2">
          <Label>Feedback</Label>
          <div className="flex gap-4">
            <Button
              variant={editedTask.feedback === 1 ? "default" : "outline"}
              onClick={() => handleFeedback(1)}
              className={`flex items-center gap-2 ${editedTask.feedback === 1 ? "bg-green-600 hover:bg-green-700" : "bg-transparent border-gray-700 hover:bg-gray-800"}`}
            >
              <ThumbsUp className="w-4 h-4" />
              Looks Good
            </Button>
            <Button
              variant={editedTask.feedback === 0 ? "default" : "outline"}
              onClick={() => handleFeedback(0)}
              className={`flex items-center gap-2 ${editedTask.feedback === 0 ? "bg-red-600 hover:bg-red-700" : "bg-transparent border-gray-700 hover:bg-gray-800"}`}
            >
              <ThumbsDown className="w-4 h-4" />
              Needs Work
            </Button>
          </div>

          <Button
            variant="outline"
            onClick={onClose}
            className="bg-transparent border-gray-700 hover:bg-gray-800 text-gray-200"
          >
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isLoading}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Check className="w-4 h-4 mr-2" />
                Save
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}