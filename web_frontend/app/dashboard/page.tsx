'use client';

import ProtectedRoute from '@/app/components/ProtectedRoute';
import { useSession } from 'next-auth/react';

export default function Dashboard() {
  const { data: session } = useSession();

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#1A1A1A] text-white p-8">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-roboto-serif mb-6">Dashboard</h1>
          
          <div className="bg-[#232424] rounded-[15px] p-6 mb-6">
            <h2 className="text-xl mb-4">Welcome, {session?.user?.email}</h2>
            <p className="text-gray-300">
              This is a protected page that can only be accessed by authenticated users.
            </p>
          </div>
          
          {/* Add your dashboard content here */}
        </div>
      </div>
    </ProtectedRoute>
  );
}