"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import CardDetail from "./card-detail";
import { Task } from "../lib/utils";

interface TaskPopupProps {
  task: Task;
  isOpen: boolean;
  onClose: () => void;
  onUpdateTask: (updatedTask: Task) => Promise<void>;
}

export default function TaskPopup({ task, isOpen, onClose, onUpdateTask }: TaskPopupProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#232424] text-gray-100 border-gray-800 max-w-4xl max-h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold font-roboto-serif">Task Details</DialogTitle>
        </DialogHeader>

        <div className="py-4">
          <CardDetail task={task} onUpdateTask={onUpdateTask} />
        </div>
      </DialogContent>
    </Dialog>
  );
  
}
