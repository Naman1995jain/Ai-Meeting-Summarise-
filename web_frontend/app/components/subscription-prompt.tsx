"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Crown, Zap, CheckCircle } from "lucide-react";

interface SubscriptionPromptProps {
  isOpen: boolean;
  onClose: () => void;
  currentCount: number;
  dailyLimit: number;
  paymentLink: string;
}

export default function SubscriptionPrompt({ 
  isOpen, 
  onClose, 
  currentCount, 
  dailyLimit, 
  paymentLink 
}: SubscriptionPromptProps) {
  
  const handleSubscribe = () => {
    // Open Stripe payment link in a new tab
    window.open(paymentLink, '_blank');
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#232424] text-gray-100 border-gray-800 max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold font-roboto-serif flex items-center gap-2">
            <Crown className="w-6 h-6 text-yellow-500" />
            Upgrade to Premium
          </DialogTitle>
        </DialogHeader>

        <div className="py-4 space-y-4">
          {/* Current usage */}
          <div className="bg-[#1A1A1A] rounded-lg p-4">
            <h3 className="text-sm font-medium text-gray-300 mb-2">Today's Usage</h3>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold text-white">
                {currentCount} / {dailyLimit}
              </span>
              <span className="text-sm text-gray-400">tasks created</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2 mt-2">
              <div 
                className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all"
                style={{ width: `${Math.min((currentCount / dailyLimit) * 100, 100)}%` }}
              ></div>
            </div>
          </div>

          {/* Limit reached message */}
          <div className="text-center py-2">
            <p className="text-gray-300">
              You've reached your daily limit of <strong>{dailyLimit} tasks</strong>.
            </p>
            <p className="text-sm text-gray-400 mt-1">
              Upgrade to create unlimited tasks!
            </p>
          </div>

          {/* Premium benefits */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-500" />
              Premium Benefits
            </h4>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>Unlimited task creation</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>Priority support</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span>30-day subscription</span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 pt-4">
            <Button
              onClick={onClose}
              variant="outline"
              className="flex-1 border-gray-600 hover:border-gray-500"
            >
              Maybe Later
            </Button>
            <Button
              onClick={handleSubscribe}
              className="flex-1 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600"
            >
              Subscribe Now
            </Button>
          </div>

          {/* Reset info */}
          <div className="text-xs text-gray-500 text-center pt-2 border-t border-gray-700">
            Your daily limit resets tomorrow at midnight
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}