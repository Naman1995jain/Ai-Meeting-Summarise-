// app/settings/page.tsx
"use client";

import { useState, useEffect } from "react";
import { Label } from "../components/ui/label";
import { Switch } from "../components/ui/switch";
import { Button } from "../components/ui/button";
import { Loader2, Check } from "lucide-react";
import Link from "next/link";
import { SquareCheckBig, Download, LaptopMinimalCheck } from "lucide-react";
import HoverHint from "../components/ui/hoverhint";
import ProtectedRoute from "../components/ProtectedRoute";
import { useSession } from "next-auth/react";

export default function SettingsPage() {
  const {data:session} =useSession();
  const [confirmBeforeSave, setConfirmBeforeSave] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Load settings from localStorage when component mounts
  useEffect(() => {
    const savedSettings = localStorage.getItem("dotAppSettings");
    if (savedSettings) {
      const settings = JSON.parse(savedSettings);
      setConfirmBeforeSave(settings.confirmBeforeSave);
    }
  }, []);

  const saveSettings = () => {
    setIsSaving(true);

    // Simulate API call with setTimeout
    setTimeout(() => {
      const settings = {
        confirmBeforeSave
      };

      // Save settings to localStorage
      localStorage.setItem("dotAppSettings", JSON.stringify(settings));

      setIsSaving(false);
      setSavedSuccess(true);

      // Hide success message after 3 seconds
      setTimeout(() => {
        setSavedSuccess(false);
      }, 3000);
    }, 800);
  };

  return (
    <ProtectedRoute>
      <main className="min-h-screen bg-black text-gray-100 p-4 md:p-8">
        <div className="max-w-7xl mx-auto">

          <header className="mb-12">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight bg-gradient-to-r from-white to-blue-400 bg-clip-text text-transparent font-roboto-serif">Settings</h1>
            <p className="text-gray-400 mt-2 font-roboto-serif">Customize your DOT experience</p>
          </header>

          <div className="bg-[#232424] rounded-xl overflow-hidden">
            <div className="bg-[#3B3B3B] px-6 py-4">
              <h2 className="text-lg font-medium font-roboto-serif">User Preferences</h2>
            </div>

            <div className="p-6 space-y-8">
              <div className="space-y-6">
                <h3 className="text-xl font-medium text-white">Task Processing</h3>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="confirm-toggle" className="text-base">Confirm Before Saving</Label>
                    <p className="text-sm text-gray-400 mt-1">
                      When enabled, you'll be prompted to review and edit task details before saving
                    </p>
                  </div>
                  <Switch
                    id="confirm-toggle"
                    checked={confirmBeforeSave}
                    onCheckedChange={setConfirmBeforeSave}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-gray-800">
                <Button
                  onClick={saveSettings}
                  disabled={isSaving}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : savedSuccess ? (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Saved!
                    </>
                  ) : (
                    "Save Settings"
                  )}
                </Button>
              </div>
            </div>
          </div>
          <div className="mx-auto mt-10">
          <h1 className="text-3xl font-roboto-serif mb-6">User Profile</h1>
          
          <div className="bg-[#232424] rounded-[15px] p-6 mb-6">
            <h2 className="text-xl mb-4">Welcome, {session?.user?.email}</h2>
            <p className="text-gray-300">
              This is a protected page that can only be accessed by authenticated users.
            </p>
          </div>
          
          {/* Add your dashboard content here */}
        </div>
        </div>
        
      </main>
    </ProtectedRoute>
  );
}