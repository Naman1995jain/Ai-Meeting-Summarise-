'use client';

import { useState, useEffect } from 'react';

type TaskData = {
  date?: string;
  projectname?: string;
  time?: string;
  task?: string;
  assigned_to?: string;
  estimated_end_date?: string;
  [key: string]: string | undefined;
};

export default function Home() {
  const [input, setInput] = useState('');
  const [responseData, setResponseData] = useState<TaskData | null>(null);
  const [isEditable, setIsEditable] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawResponse, setRawResponse] = useState<string | null>(null);
  const [availableProjects, setAvailableProjects] = useState<string[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [recordingStatus, setRecordingStatus] = useState('');

  useEffect(() => {
    if (isEditable) {
      fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/get-available-projects`)

        .then((res) => res.json())
        .then((data) => {
          if (data.success) setAvailableProjects(data.projects);
        })
        .catch((err) => console.error('Failed to fetch projects', err));
    }
  }, [isEditable]);

  const startRecording = async () => {
    try {
      setRecordingStatus('Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setRecordingStatus('Recording in progress...');
      
      const recorder = new MediaRecorder(stream);
      const audioChunks: BlobPart[] = [];
      
      recorder.addEventListener('dataavailable', (event) => {
        audioChunks.push(event.data);
      });
      
      recorder.addEventListener('stop', async () => {
        setRecordingStatus('Processing audio...');
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
        
        // Create a FormData object to send the audio file
        const formData = new FormData();
        formData.append('file', audioBlob, 'recording.webm');
        
        try {
          const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/voice-to-text-sr/`, {

            method: 'POST',
            body: formData,
          });
          
          const data = await response.json();
          
          if (data.success) {
            setInput(data.text);
            setRecordingStatus('');
          } else {
            setError(`Voice transcription failed: ${data.error}`);
            setRecordingStatus('');
          }
        } catch (err) {
          setError('Network error during transcription.');
          setRecordingStatus('');
        }
        
        // Stop all audio tracks
        stream.getTracks().forEach(track => track.stop());
      });
      
      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
    } catch (err) {
      setError(`Failed to access microphone: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setRecordingStatus('');
    }
  };
  
  const stopRecording = () => {
    if (mediaRecorder) {
      mediaRecorder.stop();
      setIsRecording(false);
    }
  };

  const handleSubmit = async () => {
    if (!input.trim()) return;

    setIsLoading(true);
    setError(null);
    setRawResponse(null);

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/process-text`, {

        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input }),
      });

      const data = await res.json();

      if (data.success) {
        try {
          // Parse the response directly - should now be clean JSON
          const parsed = JSON.parse(data.parsed);
          setResponseData(parsed);
          setIsEditable(false);
        } catch (err) {
          setError(`Failed to parse response: ${err instanceof Error ? err.message : 'Unknown error'}`);
          setRawResponse(data.parsed);
        }
      } else {
        setError(data.error || 'Unknown error occurred');
        if (data.raw_response) {
          setRawResponse(data.raw_response);
        }
      }
    } catch (err) {
      setError('Network error. Please check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFieldChange = (key: string, value: string) => {
    if (!responseData) return;

    setResponseData({
      ...responseData,
      [key]: value,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      handleSubmit();
    }
  };

  const handleSaveTask = async () => {
    if (!responseData) return;

    setIsLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/save-task`, {

        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(responseData),
      });

      const data = await res.json();

      if (data.success) {
        alert('Task saved successfully!');
        setInput('');
        setResponseData(null);
      } else {
        setError(data.error || 'Failed to save task');
      }
    } catch (err) {
      setError('Network error while saving task');
    } finally {
      setIsLoading(false);
    }
  };

  // Field labels mapping for better UI presentation
  const fieldLabels: Record<string, string> = {
    date: 'Date',
    projectname: 'Project Name',
    time: 'Time Spent',
    task: 'Task Description',
    assigned_to: 'Assigned To',
    status:'Status',
    estimated_end_date: 'Estimated End Date'
  };

  // Order for fields to display
  const fieldOrder = ['date', 'projectname', 'time', 'task', 'assigned_to','status', 'estimated_end_date'];

  return (
    <main className="p-8 max-w-3xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Smart Task Logger</h1>
      <a href="/data" className='text-blue-500'>View Data</a>

      <div className="mb-6 mt-6">
        <div className="w-full border border-gray-300 rounded p-3 mb-2">
          {recordingStatus && (
            <div className="mb-2 text-blue-600 font-medium">{recordingStatus}</div>
          )}
          <div className="flex items-center mb-2">
            <button
              className={`px-4 py-2 rounded mr-2 ${isRecording 
                ? 'bg-red-600 hover:bg-red-700 text-white' 
                : 'bg-blue-600 hover:bg-blue-700 text-white'}`}
              onClick={isRecording ? stopRecording : startRecording}
              disabled={isLoading}
            >
              {isRecording ? 'Stop Recording' : 'Start Recording'}
            </button>
            {input && (
              <button
                className="border border-gray-300 px-4 py-2 rounded hover:bg-gray-100"
                onClick={() => setInput('')}
              >
                Clear
              </button>
            )}
          </div>
          
          {input && (
            <div className="mt-2">
              <p className="text-gray-700 font-medium">Transcribed Text:</p>
              <p className="p-2 bg-gray-50 rounded mt-1">{input}</p>
            </div>
          )}
        </div>

        <button
          className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:bg-blue-400"
          onClick={handleSubmit}
          disabled={isLoading || !input.trim()}
        >
          {isLoading ? 'Processing...' : 'Submit'}
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-6 rounded">
          <p className="font-bold">Error</p>
          <p>{error}</p>

          {rawResponse && (
            <div className="mt-2">
              <p className="font-bold">Raw Response:</p>
              <pre className="bg-gray-100 p-2 mt-1 overflow-x-auto text-sm">{rawResponse}</pre>
            </div>
          )}
        </div>
      )}

      {responseData && (
        <div className="mt-8 bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Parsed Task Details</h2>
            <button
              className="text-sm text-blue-600 font-medium hover:text-blue-800 flex items-center"
              onClick={() => setIsEditable((prev) => !prev)}
            >
              {isEditable ? 'Done Editing' : 'Edit Details'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50">
                  <th className="py-3 px-4 text-left border-b border-gray-200 font-medium text-gray-600">Field</th>
                  <th className="py-3 px-4 text-left border-b border-gray-200 font-medium text-gray-600">Value</th>
                </tr>
              </thead>
              <tbody>
                {fieldOrder.map((key) => {
                  const value = responseData[key] || '';
                  const label = fieldLabels[key] || key.charAt(0).toUpperCase() + key.slice(1);

                  return (
                    <tr key={key} className="hover:bg-gray-50">
                      <td className="py-3 px-4 border-b border-gray-200 font-medium">{label}</td>
                      <td className="py-3 px-4 border-b border-gray-200">
                        {isEditable ? (
                          key === 'projectname' ? (
                            <div className="flex gap-2">
                              <select
                                className="border border-gray-300 rounded p-2 w-1/2"
                                value={availableProjects.includes(value) ? value : ''}
                                onChange={(e) => handleFieldChange(key, e.target.value)}
                              >
                                <option value="">-- Select Project --</option>
                                {availableProjects.map((proj) => (
                                  <option key={proj} value={proj}>
                                    {proj}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                className="border border-gray-300 rounded p-2 w-1/2"
                                placeholder="Or enter custom"
                                value={!availableProjects.includes(value) ? value : ''}
                                onChange={(e) => handleFieldChange(key, e.target.value)}
                              />
                            </div>
                          ) : key.includes('date') ? (
                            <input
                              type="date"
                              className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              value={value}
                              onChange={(e) => handleFieldChange(key, e.target.value)}
                            />
                          ) : (
                            <input
                              type="text"
                              className="w-full border border-gray-300 rounded p-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              value={value}
                              onChange={(e) => handleFieldChange(key, e.target.value)}
                            />
                          )
                        ) : (
                          <span>{value || '-'}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Action buttons */}
          <div className="mt-6 flex justify-end gap-3">
            <button
              className="border border-gray-300 bg-white px-4 py-2 rounded hover:bg-gray-50"
              onClick={() => setResponseData(null)}
            >
              Discard
            </button>

            <button
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 disabled:bg-green-400"
              onClick={handleSaveTask}
              disabled={isLoading}
            >
              {isLoading ? 'Saving...' : 'Save Task'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}