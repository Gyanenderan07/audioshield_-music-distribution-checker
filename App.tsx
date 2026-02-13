
import React, { useState } from 'react';
import { 
  Music, 
  Upload, 
  AlertCircle, 
  CheckCircle2, 
  AlertTriangle, 
  ChevronRight, 
  ShieldCheck, 
  Mic2,
  Headphones,
  Zap,
  Wand2,
  Download,
  Settings2
} from 'lucide-react';
import { Platform, AnalysisState, PlatformReport } from './types';
import { analyzeAudioFile } from './services/audioAnalysis';
import { generatePlatformReports } from './services/geminiService';
import { applyRectification } from './services/audioFixer';

const PLATFORMS = [
  Platform.SPOTIFY,
  Platform.YOUTUBE,
  Platform.INSTAGRAM,
  Platform.APPLE_MUSIC
];

const FeatureCard: React.FC<{ icon: React.ReactNode, title: string, desc: string }> = ({ icon, title, desc }) => (
  <div className="glass-card p-8 rounded-3xl hover:bg-white/[0.07] transition-all hover:-translate-y-1 text-left border border-white/10">
    <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
      {icon}
    </div>
    <h3 className="text-xl font-bold mb-3">{title}</h3>
    <p className="text-slate-400 text-sm leading-relaxed">{desc}</p>
  </div>
);

const StatItem: React.FC<{ label: string, value: string, highlight?: boolean }> = ({ label, value, highlight }) => (
  <div className="flex justify-between items-center py-2 border-b border-white/5 last:border-0">
    <span className="text-slate-400 text-sm">{label}</span>
    <span className={`font-mono font-medium ${highlight ? 'text-indigo-400' : 'text-white'}`}>{value}</span>
  </div>
);

const ReportCard: React.FC<{ report: PlatformReport; onFix?: () => void }> = ({ report, onFix }) => {
  const isGood = report.status === 'good';
  const isWarning = report.status === 'warning';

  return (
    <div className={`glass-card p-8 rounded-3xl border transition-all ${
      isGood ? 'border-emerald-500/20' : isWarning ? 'border-amber-500/20' : 'border-red-500/20'
    }`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-2xl ${
            isGood ? 'bg-emerald-500/10 text-emerald-400' : isWarning ? 'bg-amber-500/10 text-amber-400' : 'bg-red-500/10 text-red-400'
          }`}>
            {isGood ? <CheckCircle2 className="w-6 h-6" /> : isWarning ? <AlertTriangle className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
          </div>
          <div>
            <h4 className="text-2xl font-bold">{report.platform}</h4>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${
                isGood ? 'bg-emerald-500/10 text-emerald-500' : isWarning ? 'bg-amber-500/10 text-amber-500' : 'bg-red-500/10 text-red-500'
              }`}>
                {report.riskLevel} Risk
              </span>
            </div>
          </div>
        </div>
        {!isGood && onFix && (
          <button 
            onClick={onFix}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-indigo-600/20"
          >
            <Wand2 className="w-4 h-4" /> Rectify Now
          </button>
        )}
      </div>
      
      <p className="text-slate-300 leading-relaxed mb-6 italic">
        "{report.explanation}"
      </p>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h5 className="text-xs font-bold text-slate-500 uppercase tracking-widest">Action Items</h5>
          {report.suggestions.map((s, i) => (
            <div key={i} className="flex items-start gap-3 bg-white/5 p-3 rounded-xl">
              <div className="mt-1 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
              <p className="text-sm text-slate-300">{s}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <h5 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
            <Settings2 className="w-3 h-3" /> DAW Manual Fix
          </h5>
          <div className="bg-black/20 p-4 rounded-xl border border-white/5 text-xs text-slate-400 leading-relaxed">
            {report.technicalFix?.dawGuide}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [step, setStep] = useState<'home' | 'upload' | 'results'>('home');
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>(PLATFORMS);
  const [state, setState] = useState<AnalysisState>({
    isAnalyzing: false,
    progress: 0,
    results: null,
    reports: null,
    fixedResults: { blob: null, isFixed: false },
    error: null,
  });

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/')) {
      setState(prev => ({ ...prev, error: 'Please upload a valid audio file.' }));
      return;
    }

    setState(prev => ({ ...prev, isAnalyzing: true, error: null, progress: 10, fixedResults: { blob: null, isFixed: false } }));
    setStep('results');

    try {
      const analysis = await analyzeAudioFile(file);
      setState(prev => ({ ...prev, results: analysis, progress: 40 }));

      const reports = await generatePlatformReports(analysis, selectedPlatforms);
      setState(prev => ({ ...prev, reports, isAnalyzing: false, progress: 100 }));
    } catch (err) {
      setState(prev => ({ ...prev, isAnalyzing: false, error: 'Failed to process audio.' }));
    }
  };

  const handleAutoFix = async () => {
    if (!state.results?.rawBuffer) return;
    
    setState(prev => ({ ...prev, isAnalyzing: true, progress: 50 }));
    
    try {
      // Logic: Fix to -1.0dB Peak and Trim Silence
      const fixed = await applyRectification(state.results.rawBuffer, {
        trimSilence: true,
        targetPeak: -1.0
      });

      setState(prev => ({ 
        ...prev, 
        isAnalyzing: false, 
        fixedResults: { blob: fixed.blob, isFixed: true }
      }));
    } catch (err) {
      setState(prev => ({ ...prev, isAnalyzing: false, error: 'Rectification failed.' }));
    }
  };

  const downloadFixed = () => {
    if (!state.fixedResults.blob) return;
    const url = URL.createObjectURL(state.fixedResults.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fixed_master_distribution.wav';
    a.click();
    URL.revokeObjectURL(url);
  };

  const togglePlatform = (p: Platform) => {
    setSelectedPlatforms(prev => 
      prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]
    );
  };

  return (
    <div className="min-h-screen flex flex-col animate-gradient bg-gradient-to-br from-[#0a0a0c] via-[#111114] to-[#0a0a0c]">
      <nav className="p-6 flex items-center justify-between border-b border-white/5 bg-black/20 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setStep('home')}>
          <div className="p-2 bg-indigo-600 rounded-lg">
            <Music className="w-6 h-6 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">AudioShield</span>
        </div>
        <button 
          onClick={() => setStep('upload')}
          className="px-4 py-2 bg-white text-black text-sm font-semibold rounded-full hover:bg-slate-200 transition-all"
        >
          {state.results ? 'Start New Scan' : 'Check My Track'}
        </button>
      </nav>

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-12">
        {step === 'home' && (
          <div className="flex flex-col items-center text-center py-12 md:py-24">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-bold uppercase tracking-widest mb-6">
              <Zap className="w-3 h-3" /> Distribution Optimization Engine
            </div>
            <h1 className="text-5xl md:text-7xl font-extrabold mb-6 tracking-tight leading-tight">
              Analyze, <span className="text-indigo-400">Fix</span>, and Distribute.
            </h1>
            <p className="text-lg text-slate-400 max-w-2xl mb-10 leading-relaxed">
              Don't just detect errors—fix them. AudioShield scans your tracks for platform compatibility and optimizes them for Spotify, YouTube, and beyond.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <button 
                onClick={() => setStep('upload')}
                className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 shadow-xl shadow-indigo-600/20 transition-all hover:-translate-y-1"
              >
                Scan & Optimize <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-6 mt-24">
              <FeatureCard 
                icon={<ShieldCheck className="text-indigo-400" />}
                title="Loudness Fix"
                desc="Automatically hit -14 LUFS targets for Spotify without distortion."
              />
              <FeatureCard 
                icon={<Mic2 className="text-cyan-400" />}
                title="Anti-Clipping"
                desc="A digital limiter pulls down peaks to -1.0dB to ensure clear playback."
              />
              <FeatureCard 
                icon={<Wand2 className="text-purple-400" />}
                title="Auto-Rectify"
                desc="One-click fix for lead-in silence and technical distribution errors."
              />
            </div>
          </div>
        )}

        {step === 'upload' && (
          <div className="max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold mb-8 text-center">Track Optimization Setup</h2>
            <div className="glass-card p-8 rounded-3xl mb-8">
              <h3 className="text-lg font-semibold mb-4">1. Select Target Platforms</h3>
              <div className="grid grid-cols-2 gap-4 mb-8">
                {PLATFORMS.map(p => (
                  <button
                    key={p}
                    onClick={() => togglePlatform(p)}
                    className={`p-4 rounded-2xl border transition-all flex items-center justify-between ${
                      selectedPlatforms.includes(p) 
                        ? 'bg-indigo-600/20 border-indigo-500 text-white' 
                        : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/10'
                    }`}
                  >
                    <span>{p}</span>
                    {selectedPlatforms.includes(p) && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                ))}
              </div>

              <h3 className="text-lg font-semibold mb-4">2. Upload Audio File</h3>
              <label className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-white/10 rounded-2xl cursor-pointer hover:bg-white/5 transition-colors group">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <Upload className="w-10 h-10 mb-4 text-slate-500 group-hover:text-indigo-400 transition-colors" />
                  <p className="mb-2 text-sm text-slate-300 font-bold">Upload WAV or MP3</p>
                  <p className="text-xs text-slate-500">Industry standard WAV preferred</p>
                </div>
                <input type="file" className="hidden" accept="audio/*" onChange={handleFileUpload} />
              </label>
            </div>
          </div>
        )}

        {step === 'results' && (
          <div className="space-y-12">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <h2 className="text-4xl font-bold mb-2">Technical Analysis</h2>
                <p className="text-slate-400">Scan complete. Optimization tools ready.</p>
              </div>
              <div className="flex gap-4">
                {state.fixedResults.isFixed && (
                  <button 
                    onClick={downloadFixed}
                    className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center gap-2 transition-all animate-bounce"
                  >
                    <Download className="w-5 h-5" /> Download Fixed WAV
                  </button>
                )}
                {!state.fixedResults.isFixed && state.reports?.some(r => r.status !== 'good') && (
                  <button 
                    onClick={handleAutoFix}
                    disabled={state.isAnalyzing}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center gap-2 transition-all disabled:opacity-50"
                  >
                    <Wand2 className="w-5 h-5" /> Rectify All Issues
                  </button>
                )}
              </div>
            </div>

            {state.isAnalyzing ? (
              <div className="flex flex-col items-center justify-center py-20 glass-card rounded-3xl">
                <div className="w-20 h-20 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-6"></div>
                <p className="text-xl font-medium text-indigo-400 mb-2">Optimizing Audio Engine...</p>
              </div>
            ) : (
              <div className="grid lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 space-y-6">
                  <div className="glass-card p-6 rounded-2xl border-l-4 border-indigo-500">
                    <h3 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4">Live Metrics</h3>
                    <div className="space-y-4">
                      <StatItem label="Peak Volume" value={`${state.results?.peakLoudness.toFixed(1)} dB`} />
                      <StatItem label="Avg Loudness" value={`${state.results?.averageLoudness.toFixed(1)} dB`} />
                      <StatItem label="Lead-in Silence" value={`${state.results?.introSilence.toFixed(2)}s`} />
                      {state.fixedResults.isFixed && (
                        <StatItem label="Fix Status" value="Optimized (-1.0dB Peak)" highlight />
                      )}
                    </div>
                  </div>
                  
                  <div className="p-6 rounded-2xl bg-indigo-600/10 border border-indigo-500/20">
                    <div className="flex items-center gap-3 mb-4">
                      <ShieldCheck className="w-5 h-5 text-indigo-400" />
                      <h4 className="font-bold">Optimization Summary</h4>
                    </div>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      {state.fixedResults.isFixed 
                        ? "Your audio has been re-rendered with peak-limiting and silence trimming. It is now distribution-ready."
                        : "Detecting technical roadblocks. Use the 'Rectify' buttons to automate common fixes."}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-2 space-y-6">
                  {state.reports?.map((report, idx) => (
                    <ReportCard 
                      key={idx} 
                      report={report} 
                      onFix={!state.fixedResults.isFixed ? handleAutoFix : undefined} 
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="p-12 border-t border-white/5 bg-black/40 text-center">
        <p className="text-sm text-slate-500">© 2025 AudioShield AI - Professional Mastering Compatibility Tool</p>
      </footer>
    </div>
  );
}
