'use client';

import { useEffect, useState } from 'react';
import { Button } from '../components/ui/button';
import { DownloadIcon, RefreshCw, ExternalLink, AlertCircle } from 'lucide-react';
import Link from "next/link";
import { SquareCheckBig, Settings, LaptopMinimalCheck } from "lucide-react";
import HoverHint from "../components/ui/hoverhint";
import ProtectedRoute from '../components/ProtectedRoute';
interface Project {
  name: string;
  value: string;
  excerpt?: Record<string, any>[];
  error?: string;
}

export default function DownloadPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      setRefreshing(true);
      setError(null);

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects`);


      if (!res.ok) {
        throw new Error(`API error: ${res.status}`);
      }

      const data = await res.json();

      setProjects(data.projects);
      setSelectedProject(null); // Reset selection on refresh
    } catch (err) {
      setError('Failed to load projects. Please check your connection and try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchExcerpt = async (project: Project) => {
    try {
      setSelectedProject({ ...project, excerpt: undefined, error: undefined });

      const excerptRes = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${encodeURIComponent(project.value)}/excerpt`);


      if (!excerptRes.ok) {
        throw new Error(`API error: ${excerptRes.status}`);
      }

      const excerptData = await excerptRes.json();

      setSelectedProject({
        ...project,
        excerpt: excerptData.excerpt,
        error: excerptData.error,
      });
    } catch (err) {
      setSelectedProject({ ...project, error: 'Failed to fetch excerpt. Please try again.' });
    }
  };

  const handleDownload = async (projectName: string) => {
    try {
      setIsDownloading(true);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${encodeURIComponent(projectName)}/download`);

      if (!response.ok) throw new Error('Download failed');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${projectName}_tasks.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Download failed. Please try again later.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <ProtectedRoute>
      <main className="min-h-screen bg-gradient-to-b from-gray-950 to-black text-gray-100 p-4 md:p-8">
        <div className="max-w-7xl mx-auto">
          <header className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent mb-2">
                Project Downloads
              </h1>
              <p className="text-gray-400 text-sm">Export project data as CSV files</p>
            </div>

            <Button
              onClick={fetchProjects}
              disabled={refreshing}
              className="bg-gray-800 hover:bg-gray-700 text-gray-300 border border-gray-700 transition-all"
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Refreshing...' : 'Refresh List'}
            </Button>
          </header>

          {error && (
            <div className="flex items-center gap-3 text-red-400 p-4 border border-red-800 rounded-lg bg-red-950/20 mb-6">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <div className="grid md:grid-cols-3 gap-6">
            <div className="md:col-span-1">
              <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 h-full">
                <label htmlFor="project-select" className="block mb-3 font-medium text-gray-300">
                  Available Projects
                </label>

                {loading ? (
                  <div className="flex items-center justify-center p-8">
                    <RefreshCw className="animate-spin h-6 w-6 text-blue-500" />
                  </div>
                ) : projects.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No projects available</p>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto pr-2 custom-scrollbar">
                    {projects.map((project) => (
                      <button
                        key={project.value}
                        onClick={() => fetchExcerpt(project)}
                        className={`w-full text-left p-3 rounded-md transition-all text-sm ${selectedProject?.value === project.value
                            ? 'bg-blue-600/20 border border-blue-500/40 text-blue-300'
                            : 'bg-gray-800/40 border border-gray-700 hover:bg-gray-800 text-gray-300'
                          }`}
                      >
                        {project.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 h-full">
                {!selectedProject ? (
                  <div className="text-center py-12 text-gray-500">
                    <ExternalLink className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>Select a project to view sample data</p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex justify-between items-center">
                      <h2 className="text-xl font-medium text-white">{selectedProject.name}</h2>
                      <Button
                        size="sm"
                        onClick={() => handleDownload(selectedProject.value)}
                        disabled={isDownloading || !!selectedProject.error}
                        className="bg-blue-600 hover:bg-blue-700 transition-all"
                      >
                        <DownloadIcon className={`mr-2 h-4 w-4 ${isDownloading ? 'animate-bounce' : ''}`} />
                        {isDownloading ? 'Downloading...' : 'Download CSV'}
                      </Button>
                    </div>

                    {selectedProject.error ? (
                      <div className="bg-red-950/20 border border-red-800/40 rounded-lg p-4 text-red-400 text-sm">
                        <div className="flex gap-2 items-center">
                          <AlertCircle className="h-4 w-4 flex-shrink-0" />
                          <p>{selectedProject.error}</p>
                        </div>
                      </div>
                    ) : !selectedProject.excerpt ? (
                      <div className="flex justify-center items-center py-12">
                        <RefreshCw className="animate-spin h-6 w-6 text-blue-500" />
                      </div>
                    ) : selectedProject.excerpt.length === 0 ? (
                      <p className="text-gray-500 text-center py-8">No sample data available for this project.</p>
                    ) : (
                      <>
                        <div className="overflow-x-auto -mx-5">
                          <div className="px-5 pb-2">
                            <table className="w-full text-left text-sm border border-gray-700 rounded">
                              <thead className="bg-gray-800 text-gray-300">
                                <tr>
                                  {Object.keys(selectedProject.excerpt[0]).map((key) => (
                                    <th key={key} className="px-4 py-3 border-b border-gray-700 font-medium">{key}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {selectedProject.excerpt.map((row, i) => (
                                  <tr key={i} className="hover:bg-gray-800/30">
                                    {Object.values(row).map((val: any, j) => (
                                      <td key={j} className="px-4 py-3 border-b border-gray-700 text-gray-400">
                                        {val === null ? 'null' : val.toString()}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                        <div className="flex items-center text-gray-500 text-xs mt-2">
                          <p>Showing {selectedProject.excerpt.length} sample records</p>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(59, 130, 246, 0.5);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(59, 130, 246, 0.7);
        }
      `}</style>
      </main>
    </ProtectedRoute>
  );
}