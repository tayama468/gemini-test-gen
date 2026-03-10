import React, { useState, useEffect } from 'react';
import { 
  Terminal, 
  FileCode, 
  Play, 
  Save, 
  RefreshCw, 
  Search, 
  ChevronRight, 
  CheckCircle2, 
  AlertCircle,
  Code,
  FileText
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { generateVitestCode } from '../gemini-service';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface FileItem {
  path: string;
  name: string;
}

export default function App() {
  const [files, setFiles] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [generatedTest, setGeneratedTest] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchFiles();
  }, []);

  const fetchFiles = async () => {
    try {
      const res = await fetch('/api/files');
      const data = await res.json();
      // Filter for JS/TS files
      const filtered = data.filter((f: string) => 
        (f.endsWith('.js') || f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.jsx')) &&
        !f.includes('.test.') && !f.includes('.spec.')
      );
      setFiles(filtered);
    } catch (err) {
      console.error('Failed to fetch files', err);
    }
  };

  const handleFileSelect = async (path: string) => {
    setSelectedFile(path);
    setGeneratedTest('');
    try {
      const res = await fetch(`/api/file-content?path=${encodeURIComponent(path)}`);
      const data = await res.json();
      setFileContent(data.content);
    } catch (err) {
      console.error('Failed to read file', err);
    }
  };

  const handleGenerate = async () => {
    if (!selectedFile || !fileContent) return;
    setIsGenerating(true);
    setStatus({ type: 'info', message: 'Generating test code with Gemini...' });
    try {
      const testCode = await generateVitestCode(selectedFile, fileContent);
      // Extract code from markdown if present
      const codeMatch = testCode?.match(/```(?:typescript|javascript|ts|js)?\n([\s\S]*?)```/);
      const cleanedCode = codeMatch ? codeMatch[1] : testCode;
      setGeneratedTest(cleanedCode || '');
      setStatus({ type: 'success', message: 'Test generated successfully!' });
    } catch (err) {
      setStatus({ type: 'error', message: 'Generation failed. Check console.' });
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!selectedFile || !generatedTest) return;
    const testPath = selectedFile.replace(/\.(js|ts|tsx|jsx)$/, '.test.$1');
    try {
      const res = await fetch('/api/save-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: testPath, content: generatedTest }),
      });
      if (res.ok) {
        setStatus({ type: 'success', message: `Saved to ${testPath}` });
      } else {
        throw new Error('Failed to save');
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'Failed to save test file.' });
    }
  };

  const filteredFiles = files.filter(f => f.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#E0E0E0] font-sans selection:bg-emerald-500/30">
      {/* Header */}
      <header className="border-b border-white/5 bg-black/40 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.4)]">
              <Terminal size={18} className="text-black" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">GeminiCLI</h1>
              <p className="text-[10px] uppercase tracking-widest text-emerald-500/70 font-mono">Test Generation Engine</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {status && (
              <motion.div 
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs flex items-center gap-2 border",
                  status.type === 'success' ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" :
                  status.type === 'error' ? "bg-red-500/10 border-red-500/20 text-red-400" :
                  "bg-blue-500/10 border-blue-500/20 text-blue-400"
                )}
              >
                {status.type === 'success' ? <CheckCircle2 size={14} /> : status.type === 'error' ? <AlertCircle size={14} /> : <RefreshCw size={14} className="animate-spin" />}
                {status.message}
              </motion.div>
            )}
            <button 
              onClick={fetchFiles}
              className="p-2 hover:bg-white/5 rounded-lg transition-colors text-white/60 hover:text-white"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-12 gap-8 h-[calc(100vh-4rem)]">
        {/* Sidebar - File List */}
        <div className="col-span-3 flex flex-col gap-4 border-r border-white/5 pr-6 overflow-hidden">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" size={16} />
            <input 
              type="text"
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-emerald-500/50 transition-colors"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar">
            {filteredFiles.map((file) => (
              <button
                key={file}
                onClick={() => handleFileSelect(file)}
                className={cn(
                  "w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center gap-3 group",
                  selectedFile === file 
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" 
                    : "text-white/50 hover:text-white hover:bg-white/5 border border-transparent"
                )}
              >
                <FileCode size={16} className={cn(selectedFile === file ? "text-emerald-400" : "text-white/20 group-hover:text-white/40")} />
                <span className="truncate">{file.split('/').pop()}</span>
                {selectedFile === file && <ChevronRight size={14} className="ml-auto" />}
              </button>
            ))}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="col-span-9 flex flex-col gap-6 overflow-hidden">
          {selectedFile ? (
            <>
              {/* File Header & Actions */}
              <div className="flex items-center justify-between bg-white/5 p-4 rounded-2xl border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-white/5 rounded-lg">
                    <Code size={20} className="text-emerald-500" />
                  </div>
                  <div>
                    <h2 className="text-sm font-medium">{selectedFile}</h2>
                    <p className="text-xs text-white/40">Ready to generate Vitest suite</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={handleGenerate}
                    disabled={isGenerating}
                    className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-black font-semibold rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/20"
                  >
                    {isGenerating ? <RefreshCw size={16} className="animate-spin" /> : <Play size={16} />}
                    Generate Test
                  </button>
                  {generatedTest && (
                    <button
                      onClick={handleSave}
                      className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl text-sm transition-all border border-white/10"
                    >
                      <Save size={16} />
                      Save File
                    </button>
                  )}
                </div>
              </div>

              {/* Code Views */}
              <div className="flex-1 grid grid-cols-2 gap-6 overflow-hidden">
                {/* Source Code */}
                <div className="flex flex-col gap-2 overflow-hidden">
                  <div className="flex items-center gap-2 px-2 text-[10px] uppercase tracking-widest text-white/30 font-bold">
                    <FileText size={12} /> Source Code
                  </div>
                  <div className="flex-1 bg-black/60 rounded-2xl border border-white/5 p-4 overflow-auto font-mono text-xs leading-relaxed custom-scrollbar">
                    <pre className="text-white/70">{fileContent}</pre>
                  </div>
                </div>

                {/* Generated Test */}
                <div className="flex flex-col gap-2 overflow-hidden">
                  <div className="flex items-center gap-2 px-2 text-[10px] uppercase tracking-widest text-emerald-500/50 font-bold">
                    <Terminal size={12} /> Generated Vitest Code
                  </div>
                  <div className="flex-1 bg-black/60 rounded-2xl border border-emerald-500/10 p-4 overflow-auto font-mono text-xs leading-relaxed custom-scrollbar relative">
                    {isGenerating ? (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/40 backdrop-blur-sm">
                        <div className="w-12 h-12 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
                        <p className="text-emerald-500 text-sm animate-pulse">Gemini is thinking...</p>
                      </div>
                    ) : generatedTest ? (
                      <div className="markdown-body prose prose-invert prose-sm max-w-none">
                        <Markdown>{`\`\`\`typescript\n${generatedTest}\n\`\`\``}</Markdown>
                      </div>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-white/20 gap-3">
                        <Terminal size={48} strokeWidth={1} />
                        <p className="text-sm">Select a file and click generate</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-white/20 gap-6">
              <div className="w-24 h-24 bg-white/5 rounded-3xl flex items-center justify-center border border-white/10">
                <FileCode size={48} strokeWidth={1} />
              </div>
              <div className="text-center">
                <h3 className="text-xl font-medium text-white/60">No file selected</h3>
                <p className="text-sm max-w-xs mx-auto mt-2">Choose a JavaScript or TypeScript file from the sidebar to start generating tests.</p>
              </div>
            </div>
          )}
        </div>
      </main>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
        .markdown-body pre {
          background: transparent !important;
          padding: 0 !important;
          margin: 0 !important;
        }
        .markdown-body code {
          color: #10b981 !important;
        }
      `}</style>
    </div>
  );
}
