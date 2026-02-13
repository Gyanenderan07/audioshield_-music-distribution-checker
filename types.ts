
export enum Platform {
  SPOTIFY = 'Spotify',
  YOUTUBE = 'YouTube',
  INSTAGRAM = 'Instagram',
  APPLE_MUSIC = 'Apple Music'
}

export interface AudioAnalysis {
  duration: number;
  peakLoudness: number;
  averageLoudness: number;
  introSilence: number;
  clippingCount: number;
  format: string;
  sampleRate: number;
  rawBuffer?: AudioBuffer; // Store buffer for processing
}

export interface PlatformReport {
  platform: Platform;
  status: 'good' | 'warning' | 'error';
  riskLevel: 'Low' | 'Medium' | 'High';
  explanation: string;
  suggestions: string[];
  technicalFix?: {
    threshold?: number;
    ceiling?: number;
    gainChange?: number;
    dawGuide: string;
  };
}

export interface AnalysisState {
  isAnalyzing: boolean;
  progress: number;
  results: AudioAnalysis | null;
  reports: PlatformReport[] | null;
  fixedResults: {
    blob: Blob | null;
    isFixed: boolean;
  };
  error: string | null;
}
