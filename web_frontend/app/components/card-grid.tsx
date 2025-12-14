import { Task } from "../lib/utils";
import Card from "./card";

interface CardGridProps {
  tasks: Task[];
  onTaskSelect: (task: Task) => void;
}

export default function CardGrid({ tasks, onTaskSelect }: CardGridProps) {
  // When there are no tasks, render nothing to avoid showing the
  // prominent empty-state box. Parent pages can provide their own
  // messaging if they want a different UX.
  if (tasks.length === 0) return null;

  return (
    <div className="w-full max-w-full overflow-hidden">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 w-full">
        {tasks.map((task) => (
          <div key={task.id} className="w-full max-w-full">
            <Card
              task={task}
              onClick={onTaskSelect}
            />
          </div>
        ))}
      </div>
    </div>
  );
}