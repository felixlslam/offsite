import type { CanvasElement, Member, QAQuestion, Slide } from '../../../shared/types';
import { FreeformCanvas } from '../canvas/FreeformCanvas';
import { FeedbackSlideView } from './FeedbackSlideView';
import { PollSlideView } from './PollSlideView';
import { QASlideView } from './QASlideView';

export function SlideRenderer({
  slide,
  mode,
  questions = [],
  members = [],
  currentMemberId,
  snapToGrid = true,
  selectedElementId = null,
  editingTextId = null,
  activeEditorRef,
  onSelectElement,
  onChangeEditingTextId,
  onChangeSlide,
  onInsertCanvasElement,
  onVotePoll,
  onPollControl,
  onSubmitFeedback,
  onFeedbackControl,
  onToggleQAVote,
  onAdminQAAction,
  annotationOverlay,
}: {
  slide: Slide;
  mode: 'edit' | 'present' | 'member';
  questions?: QAQuestion[];
  members?: Member[];
  currentMemberId?: string;
  snapToGrid?: boolean;
  selectedElementId?: string | null;
  editingTextId?: string | null;
  activeEditorRef?: React.RefObject<HTMLDivElement | null>;
  onSelectElement?: (id: string | null) => void;
  onChangeEditingTextId?: (id: string | null) => void;
  onChangeSlide?: (nextSlide: Slide) => void;
  onInsertCanvasElement?: (kind: CanvasElement['type']) => void;
  onVotePoll?: (slideId: string, optionIds: string[]) => void;
  onPollControl?: (
    slideId: string,
    opts: { showResultsLive?: boolean; isLocked?: boolean; resetVotes?: boolean }
  ) => void;
  onSubmitFeedback?: (slideId: string, answers: Record<string, string | number>) => void;
  onFeedbackControl?: (
    slideId: string,
    opts: {
      showResultsLive?: boolean;
      isLocked?: boolean;
      resetResponses?: boolean;
      activeQuestionIndex?: number;
    }
  ) => void;
  onToggleQAVote?: (questionId: string) => void;
  onAdminQAAction?: (
    questionId: string,
    action: 'pin' | 'unpin' | 'toggleAnswered' | 'delete'
  ) => void;
  annotationOverlay?: React.ReactNode;
}) {
  if (slide.type === 'content') {
    return (
      <FreeformCanvas
        slide={slide}
        editable={mode === 'edit'}
        snapToGrid={snapToGrid}
        selectedElementId={selectedElementId}
        editingTextId={editingTextId}
        activeEditorRef={activeEditorRef}
        onSelectElement={onSelectElement}
        onChangeEditingTextId={onChangeEditingTextId}
        onChangeElements={(elements: CanvasElement[]) =>
          onChangeSlide?.({ ...slide, elements })
        }
        onInsertCanvasElement={onInsertCanvasElement}
        overlay={annotationOverlay}
      />
    );
  }

  if (slide.type === 'poll') {
    return (
      <PollSlideView
        slide={slide}
        mode={mode}
        currentMemberId={currentMemberId}
        onChangeSlide={(next) => onChangeSlide?.(next)}
        onVote={(optionIds) => onVotePoll?.(slide.id, optionIds)}
        onPollControl={(opts) => onPollControl?.(slide.id, opts)}
      />
    );
  }

  if (slide.type === 'feedback') {
    return (
      <FeedbackSlideView
        slide={slide}
        mode={mode}
        members={members}
        currentMemberId={currentMemberId}
        onChangeSlide={(next) => onChangeSlide?.(next)}
        onSubmitFeedback={(answers) => onSubmitFeedback?.(slide.id, answers)}
        onFeedbackControl={(opts) => onFeedbackControl?.(slide.id, opts)}
      />
    );
  }

  return (
    <QASlideView
      slide={slide}
      questions={questions}
      mode={mode}
      currentMemberId={currentMemberId}
      onChangeSlide={(next) => onChangeSlide?.(next)}
      onToggleVote={onToggleQAVote}
      onAdminAction={onAdminQAAction}
    />
  );
}
