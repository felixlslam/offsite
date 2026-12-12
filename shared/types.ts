export interface AvatarPreset {
  id: string;
  label: string;
  emoji: string;
  bgClass: string;
  hex: string;
}

export const AVATARS: AvatarPreset[] = [
  { id: 'fox', label: 'Fox', emoji: '🦊', bgClass: 'from-orange-400 to-rose-500', hex: '#f97316' },
  { id: 'owl', label: 'Owl', emoji: '🦉', bgClass: 'from-indigo-400 to-purple-600', hex: '#6366f1' },
  { id: 'panda', label: 'Panda', emoji: '🐼', bgClass: 'from-slate-600 to-slate-800', hex: '#334155' },
  { id: 'unicorn', label: 'Unicorn', emoji: '🦄', bgClass: 'from-pink-400 to-fuchsia-600', hex: '#ec4899' },
  { id: 'koala', label: 'Koala', emoji: '🐨', bgClass: 'from-teal-400 to-cyan-600', hex: '#14b8a6' },
  { id: 'lion', label: 'Lion', emoji: '🦁', bgClass: 'from-amber-400 to-orange-500', hex: '#f59e0b' },
  { id: 'octopus', label: 'Octopus', emoji: '🐙', bgClass: 'from-rose-400 to-pink-600', hex: '#f43f5e' },
  { id: 'whale', label: 'Whale', emoji: '🐳', bgClass: 'from-sky-400 to-blue-600', hex: '#0ea5e9' },
  { id: 'frog', label: 'Frog', emoji: '🐸', bgClass: 'from-emerald-400 to-green-600', hex: '#10b981' },
  { id: 'tiger', label: 'Tiger', emoji: '🐯', bgClass: 'from-yellow-400 to-amber-600', hex: '#eab308' },
  { id: 'penguin', label: 'Penguin', emoji: '🐧', bgClass: 'from-cyan-500 to-blue-700', hex: '#06b6d4' },
  { id: 'butterfly', label: 'Butterfly', emoji: '🦋', bgClass: 'from-violet-400 to-indigo-600', hex: '#8b5cf6' },
  { id: 'rocket', label: 'Rocket', emoji: '🚀', bgClass: 'from-blue-500 to-indigo-700', hex: '#3b82f6' },
  { id: 'cactus', label: 'Cactus', emoji: '🌵', bgClass: 'from-lime-500 to-emerald-600', hex: '#84cc16' },
  { id: 'astronaut', label: 'Astronaut', emoji: '🧑‍🚀', bgClass: 'from-slate-700 to-indigo-900', hex: '#4f46e5' },
  { id: 'spark', label: 'Spark', emoji: '✨', bgClass: 'from-amber-300 to-rose-500', hex: '#fbbf24' },
];

export type SlideThemeId = 'light' | 'dark' | 'indigo' | 'warm' | 'emerald';

export interface SlideThemeConfig {
  id: SlideThemeId;
  label: string;
  bgClass: string;
  textClass: string;
  mutedTextClass: string;
  surfaceClass: string;
  borderClass: string;
  previewHex: string;
  isDark: boolean;
}

export const SLIDE_THEMES: Record<SlideThemeId, SlideThemeConfig> = {
  light: {
    id: 'light',
    label: 'Crisp Light',
    bgClass: 'bg-white',
    textClass: 'text-slate-900',
    mutedTextClass: 'text-slate-500',
    surfaceClass: 'bg-slate-50/90',
    borderClass: 'border-slate-200',
    previewHex: '#ffffff',
    isDark: false,
  },
  dark: {
    id: 'dark',
    label: 'Midnight Slate',
    bgClass: 'bg-slate-900',
    textClass: 'text-slate-50',
    mutedTextClass: 'text-slate-400',
    surfaceClass: 'bg-slate-800/80',
    borderClass: 'border-slate-700',
    previewHex: '#0f172a',
    isDark: true,
  },
  indigo: {
    id: 'indigo',
    label: 'Indigo Studio',
    bgClass: 'bg-gradient-to-br from-indigo-950 via-slate-900 to-violet-950',
    textClass: 'text-white',
    mutedTextClass: 'text-indigo-200',
    surfaceClass: 'bg-white/10',
    borderClass: 'border-white/15',
    previewHex: '#1e1b4b',
    isDark: true,
  },
  warm: {
    id: 'warm',
    label: 'Warm Sand',
    bgClass: 'bg-gradient-to-br from-amber-50 via-orange-50/60 to-rose-50/40',
    textClass: 'text-stone-900',
    mutedTextClass: 'text-stone-500',
    surfaceClass: 'bg-white/80',
    borderClass: 'border-amber-200/80',
    previewHex: '#fffbeb',
    isDark: false,
  },
  emerald: {
    id: 'emerald',
    label: 'Forest Sage',
    bgClass: 'bg-gradient-to-br from-emerald-950 via-teal-950 to-slate-900',
    textClass: 'text-emerald-50',
    mutedTextClass: 'text-emerald-200/80',
    surfaceClass: 'bg-white/10',
    borderClass: 'border-emerald-400/20',
    previewHex: '#022c22',
    isDark: true,
  },
};

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export interface Member {
  id: string;
  name: string;
  avatarId: string;
  joinedAt: number;
  online: boolean;
}

export interface BaseCanvasElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  locked?: boolean;
  opacity?: number;
}

export interface TextElement extends BaseCanvasElement {
  type: 'text';
  html: string;
  backgroundColor: string;
  textColor: string;
  borderRadius: number;
  padding: number;
  borderColor?: string;
  borderWidth?: number;
  shadow?: 'none' | 'sm' | 'md';
  fontSizeScale?: number;
}

export interface TableElement extends BaseCanvasElement {
  type: 'table';
  headers: string[];
  rows: string[][];
  showHeader: boolean;
  striped: boolean;
  accentColor: string;
}

export interface ImageElement extends BaseCanvasElement {
  type: 'image';
  src: string;
  alt: string;
  fit: 'cover' | 'contain';
  borderRadius: number;
  caption?: string;
  lockAspectRatio?: boolean;
}

export type TimelineStatus = 'done' | 'current' | 'upcoming';
export type TimelineGranularity = 'date' | 'month' | 'quarter' | 'year';

export interface TimelineEvent {
  id: string;
  date: string;
  rawValue?: string;
  title: string;
  description: string;
  status: TimelineStatus;
  color: string;
}

export interface TimelineElement extends BaseCanvasElement {
  type: 'timeline';
  orientation: 'horizontal' | 'vertical';
  granularity?: TimelineGranularity;
  title?: string;
  events: TimelineEvent[];
}

export type ChartDataPoint = {
  name: string;
  [key: string]: string | number;
};

export interface ChartElement extends BaseCanvasElement {
  type: 'chart';
  chartType: 'bar' | 'line' | 'area' | 'pie';
  title: string;
  data: ChartDataPoint[];
  seriesKeys: string[];
  colors: string[];
  showLegend: boolean;
  showGrid: boolean;
}

export type CanvasElement =
  | TextElement
  | TableElement
  | ImageElement
  | TimelineElement
  | ChartElement;

export interface ContentSlide {
  id: string;
  type: 'content';
  title: string;
  theme: SlideThemeId;
  elements: CanvasElement[];
}

export interface PollOption {
  id: string;
  text: string;
  color: string;
}

export interface PollSlide {
  id: string;
  type: 'poll';
  title: string;
  theme: SlideThemeId;
  question: string;
  description?: string;
  options: PollOption[];
  allowMultiple: boolean;
  showResultsLive: boolean;
  isLocked: boolean;
  votes: Record<string, string[]>;
}

export type FeedbackQuestionKind = 'rating' | 'choice' | 'text';

export interface FeedbackQuestion {
  id: string;
  prompt: string;
  kind: FeedbackQuestionKind;
  options?: string[];
  maxRating?: number;
}

export interface FeedbackSubmission {
  memberId: string;
  memberName: string;
  avatarId: string;
  submittedAt: number;
  answers: Record<string, string | number>;
}

export interface FeedbackSlide {
  id: string;
  type: 'feedback';
  title: string;
  theme: SlideThemeId;
  description?: string;
  questions: FeedbackQuestion[];
  showResultsLive: boolean;
  isLocked: boolean;
  activeQuestionIndex?: number;
  responses: Record<string, FeedbackSubmission>;
}

export interface QASlide {
  id: string;
  type: 'qa';
  title: string;
  theme: SlideThemeId;
  prompt: string;
  subtitle?: string;
}

export type Slide = ContentSlide | PollSlide | FeedbackSlide | QASlide;

export interface QAQuestion {
  id: string;
  memberId: string;
  memberName: string;
  avatarId: string;
  text: string;
  createdAt: number;
  upvotes: string[];
  answered: boolean;
  pinned: boolean;
}

export type AnnotationTool =
  | 'mouse'
  | 'select'
  | 'pen'
  | 'highlighter'
  | 'vanishing'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'ellipse'
  | 'text'
  | 'stamp'
  | 'laser'
  | 'eraser';

export type AnnotationStampKind =
  | 'check'
  | 'cross'
  | 'star'
  | 'heart'
  | 'question'
  | 'thumbsup';

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface BaseAnnotationItem {
  id: string;
  slideId: string;
  authorId: string;
  authorName: string;
  authorRole: 'admin' | 'member';
  color: string;
  strokeWidth: number;
  createdAt: number;
}

export interface FreehandAnnotation extends BaseAnnotationItem {
  kind: 'pen' | 'highlighter' | 'vanishing';
  points: NormalizedPoint[];
  expiresAt?: number;
}

export interface ShapeAnnotation extends BaseAnnotationItem {
  kind: 'line' | 'arrow' | 'rect' | 'ellipse';
  start: NormalizedPoint;
  end: NormalizedPoint;
}

export interface TextAnnotation extends BaseAnnotationItem {
  kind: 'text';
  x: number;
  y: number;
  text: string;
  fontSize: number;
}

export interface StampAnnotation extends BaseAnnotationItem {
  kind: 'stamp';
  x: number;
  y: number;
  stamp: AnnotationStampKind;
  size: number;
}

export type AnnotationItem =
  | FreehandAnnotation
  | ShapeAnnotation
  | TextAnnotation
  | StampAnnotation;

export interface AnnotationSettings {
  allowMemberAnnotations: boolean;
  showAnnotatorNames: boolean;
}

export interface LaserPointerState {
  authorId: string;
  authorName: string;
  authorRole: 'admin' | 'member';
  slideId: string;
  x: number;
  y: number;
  color: string;
  active: boolean;
  updatedAt: number;
}

export interface Session {
  id: string;
  title: string;
  description: string;
  adminKey: string;
  createdAt: number;
  updatedAt: number;
  slidesVersion: number;
  slides: Slide[];
  currentSlideIndex: number;
  isPresenting: boolean;
  members: Member[];
  questions: QAQuestion[];
  annotations: Record<string, AnnotationItem[]>;
  annotationSettings: AnnotationSettings;
}

export type PublicSession = Omit<Session, 'adminKey'>;

export interface SessionSummary {
  id: string;
  title: string;
  description: string;
  slideCount: number;
  onlineCount: number;
  memberCount: number;
  isPresenting: boolean;
  updatedAt: number;
}
