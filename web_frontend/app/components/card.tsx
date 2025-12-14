import { Task, statusColors } from "../lib/utils";
import Tag from "./tag";
import { Clock, User, Briefcase } from "lucide-react";

interface CardProps {
  task: Task;
  onClick: (task: Task) => void;
}

export default function Card({ task, onClick }: CardProps) {
  return (
    <div onClick={() => onClick(task)} className="relative cursor-pointer group w-full max-w-full overflow-hidden">
      {/* 'New' badge removed per request */}
      
      <div className="card-glass w-full max-w-full rounded-2xl sm:rounded-3xl bg-white/3 backdrop-blur-md border border-white/10 p-3 sm:p-4 box-border">
        <div className="font-roboto-serif px-2 py-2 w-full">
          {task.createdAt && (
            <div className="date-n mb-2 text-xs sm:text-sm truncate">
              {new Date(task.createdAt).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
            </div>
          )}
          <h3 className="font-medium text-white truncate text-base sm:text-lg overflow-hidden text-ellipsis">{task.title}</h3>
        </div>
        <div className="p-2 sm:p-3 w-full overflow-hidden">

          <div className="flex items-center justify-between gap-3 sm:gap-4 mb-3 w-full overflow-hidden">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 overflow-hidden">
              {/* Project and Assignee display removed per request
              {task.project && (
                <Tag icon={<Briefcase className="w-3 h-3" />} iconColor="rgba(255,255,255,0.95)">
                  {task.project}
                </Tag>
              )}

              {task.assignee && (
                <Tag icon={<User className="w-3 h-3" />} iconColor="rgba(255,255,255,0.95)">
                  {task.assignee}
                </Tag>
              )}
              */}

              {(task as any).time && (
                <Tag icon={<Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" />} iconColor="#60A5FA">
                  {(task as any).time}
                </Tag>
              )}

              {/* Status pill inline with tags */}
              {(() => {
                const cls = statusColors[task.status as keyof typeof statusColors] || '';
                let dotColor = '#9CA3AF';
                if (cls.includes('green')) dotColor = '#34D399';
                else if (cls.includes('amber') || cls.includes('yellow')) dotColor = '#F59E0B';
                else if (cls.includes('blue')) dotColor = '#60A5FA';
                else if (cls.includes('red')) dotColor = '#EF4444';

                return (
                  <Tag icon={<span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 6, background: dotColor }} className="sm:w-2.5 sm:h-2.5" />}>
                    {task.status}
                  </Tag>
                );
              })()}
            </div>

            {/* side date removed per design */}
          </div>
          {/* Key questions are shown in the detail view only */}
        </div>
      </div>
    </div>
  );
}