import { ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface Task {
  id: string;
  title: string;
  // indicates the task was created locally and not yet persisted to backend
  isLocal?: boolean;
  // New meeting summary fields
  quick_recap?: string;
  urgent_items?: string[]; // parsed from backend JSON string
  next_steps?: { action: string }[]; // parsed from backend JSON string
  summary_sections?: { section_title: string; status: string; content: string }[];
  key_questions?: string[]; // Array of follow-up questions
  status: string;
  project: string;
  assignee: string;
  createdAt: string;
  originalInput?: string;
  feedback?: number | null; // 1 = like, 0 = dislike, null = no feedback
  model: string;
}

export const statusColors = {
  "in-progress": "text-amber-500",
  "In Progress": "text-amber-500",
  "Completed": "text-green-500",
  "to-do":"text-white",
  "To Do":"text-white",
  "pending": "text-blue-500",
  "Blocked": "text-red-500"
};

export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

