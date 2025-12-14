"use client";
import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { useDrag, useDrop } from "react-dnd";
import { toast } from "react-hot-toast";
import Card from "../components/card";
import CardDetail from "../components/card-detail";
import { Task } from "../lib/utils";

interface ApiTask {
  id: string;
  user_id?: string;
  originalInput?: string;
  title?: string;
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
  data: { tasks: ApiTask[] };
}

interface DraggableCardProps {
  task: Task;
  index: number;
  moveCard: (dragIndex: number, hoverIndex: number, column: string) => void;
  column: string;
  onClick: (task: Task) => void;
}

const DraggableCard = ({ task, index, moveCard, column, onClick }: DraggableCardProps) => {
  const [{ isDragging }, drag] = useDrag({
    type: "CARD",
    item: { index, column },
    collect: (monitor) => ({
      isDragging: monitor.isDragging(),
    }),
  });

  const [, drop] = useDrop({
    accept: "CARD",
    hover: (item: { index: number; column: string }) => {
      if (item.index !== index || item.column !== column) {
        moveCard(item.index, index, column);
        item.index = index;
        item.column = column;
      }
    },
  });

  return (
    <div ref={(node) => { if (node) { drag(drop(node as any)); } }} style={{ opacity: isDragging ? 0.5 : 1 }}>
      <Card task={task} onClick={onClick} />
    </div>
  );
};

export default function BoardPage() {
  const { data: session, status } = useSession();
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [columns, setColumns] = useState<{
    todo: Task[];
    inProgress: Task[];
    pending: Task[];
    completed: Task[];
  }>({ todo: [], inProgress: [], pending: [], completed: [] });

  // Fetch tasks
  useEffect(() => {
    const fetchTasks = async () => {
      if (status !== "authenticated" || !(session as any)?.accessToken) return;

      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/tasks/`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${(session as any).accessToken}`,
          },
        });

        if (!response.ok) throw new Error(`API responded with status: ${response.status}`);

        const data: ApiResponse = await response.json();

        if (data.status && data.data.tasks) {
          const mappedTasks: Task[] = data.data.tasks.map((apiTask) => {
            let urgent: string[] = [];
            let nextSteps: { action: string }[] = [];
            let sections: { section_title: string; status: string; content: string }[] = [];
            try { urgent = apiTask.urgent_items ? JSON.parse(apiTask.urgent_items as string) : []; } catch (e) { urgent = []; }
            try { nextSteps = apiTask.next_steps ? JSON.parse(apiTask.next_steps as string) : []; } catch (e) { nextSteps = []; }
            try { sections = apiTask.summary_sections ? JSON.parse(apiTask.summary_sections as string) : []; } catch (e) { sections = []; }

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
              feedback: apiTask.feedback !== undefined ? apiTask.feedback : null,
              model: apiTask.model || "unknown",
            };
          });

          setAllTasks(mappedTasks);
          setColumns({
            todo: mappedTasks.filter((task) => (task.status || "").toLowerCase() === "to do"),
            inProgress: mappedTasks.filter((task) => (task.status || "").toLowerCase() === "in progress"),
            pending: mappedTasks.filter((task) => (task.status || "").toLowerCase() === "pending"),
            completed: mappedTasks.filter((task) => (task.status || "").toLowerCase() === "completed"),
          });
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

        const moveCard = useCallback((dragIndex: number, hoverIndex: number, column: string) => {
          setColumns((prevColumns) => {
            const newColumns = { ...prevColumns };
            const sourceColumn = newColumns[column as keyof typeof newColumns];
            const [movedTask] = sourceColumn.splice(dragIndex, 1);
            sourceColumn.splice(hoverIndex, 0, movedTask);
            return newColumns;
          });
        }, []);

        const handleCardClick = (task: Task) => setSelectedTask(task);

        const handleUpdateTask = async (updatedTask: Task) => {
          try {
            await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/v1/tasks/${updatedTask.id}`, {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${(session as any)?.accessToken}`,
              },
              body: JSON.stringify({
                title: updatedTask.title,
                quick_recap: updatedTask.quick_recap || "",
                urgent_items: JSON.stringify(updatedTask.urgent_items || []),
                next_steps: JSON.stringify(updatedTask.next_steps || []),
                summary_sections: JSON.stringify(updatedTask.summary_sections || []),
                status: updatedTask.status,
                project: updatedTask.project,
                assignee: updatedTask.assignee,
              }),
            });

            setAllTasks((prevTasks) => {
              const newTasks = prevTasks.map((task) => (task.id === updatedTask.id ? updatedTask : task));
              setColumns({
                todo: newTasks.filter((task) => task.status.toLowerCase() === "to do"),
                inProgress: newTasks.filter((task) => task.status.toLowerCase() === "in progress"),
                pending: newTasks.filter((task) => task.status.toLowerCase() === "pending"),
                completed: newTasks.filter((task) => task.status.toLowerCase() === "completed"),
              });
              return newTasks;
            });

            setSelectedTask(updatedTask);
            toast.success("Task updated successfully");
          } catch (error) {
            console.error("Error updating task:", error);
            throw error;
          }
        };

        const renderColumn = (title: string, tasks: Task[], columnId: string) => (
          <div className="flex-1 min-w-[280px] sm:min-w-[320px] bg-[#1A1A1A] rounded-xl p-3 sm:p-4">
            <h2 className="text-base sm:text-lg font-roboto-serif text-white mb-3 sm:mb-4">{title}</h2>
            <div className="space-y-3 sm:space-y-4">
              {tasks.map((task, index) => (
                <DraggableCard key={task.id} task={task} index={index} moveCard={moveCard} column={columnId} onClick={handleCardClick} />
              ))}
            </div>
          </div>
        );

        return (
          <DndProvider backend={HTML5Backend}>
            <div className="min-h-screen bg-[#151616] p-3 sm:p-4 md:p-6">
              <h1 className="text-xl sm:text-2xl font-roboto-serif text-white mb-4 sm:mb-6">Kanban Board</h1>
              <div className="flex flex-col md:flex-row gap-3 sm:gap-4 overflow-x-auto pb-4">
                {renderColumn("To Do", columns.todo, "todo")}
                {renderColumn("In Progress", columns.inProgress, "inProgress")}
                {renderColumn("Pending", columns.pending, "pending")}
                {renderColumn("Completed", columns.completed, "completed")}
              </div>

              {selectedTask && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-3 sm:p-4 z-50">
                  <div className="bg-[#232424] rounded-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
                    <div className="flex justify-end p-3 sm:p-4">
                      <button onClick={() => setSelectedTask(null)} className="text-gray-400 hover:text-white text-xl">✕</button>
                    </div>
                    <CardDetail task={selectedTask} onUpdateTask={handleUpdateTask} />
                  </div>
                </div>
              )}
            </div>
          </DndProvider>
        );
      }