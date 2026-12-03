import { ImagePlus } from 'lucide-react';
import type { ImageElement } from '../../../shared/types';

export function ImageElementView({
  element,
  editable,
  isDarkTheme,
}: {
  element: ImageElement;
  editable?: boolean;
  isDarkTheme?: boolean;
}) {
  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{ borderRadius: `${element.borderRadius}px` }}
    >
      {element.src ? (
        <div className="relative flex-1 min-h-0 w-full overflow-hidden">
          <img
            src={element.src}
            alt={element.alt || 'Slide image'}
            draggable={false}
            className="w-full h-full select-none pointer-events-none"
            style={{
              objectFit: element.fit,
            }}
          />
          {element.caption && (
            <div className="absolute inset-x-0 bottom-0 px-3.5 py-2 bg-gradient-to-t from-black/75 via-black/45 to-transparent text-white text-xs font-medium">
              {element.caption}
            </div>
          )}
        </div>
      ) : (
        <div
          className={`w-full h-full flex flex-col items-center justify-center border-2 border-dashed p-4 text-center ${
            isDarkTheme
              ? 'border-white/25 bg-white/5 text-slate-300'
              : 'border-slate-300 bg-slate-50 text-slate-500'
          }`}
          style={{ borderRadius: `${element.borderRadius}px` }}
        >
          <ImagePlus className="w-8 h-8 mb-2 opacity-60" />
          <p className="text-sm font-semibold">
            {editable ? 'Upload or paste an image URL' : 'No image set'}
          </p>
          {editable && (
            <p className="text-xs opacity-70 mt-0.5">Select this frame to upload in Inspector</p>
          )}
        </div>
      )}
    </div>
  );
}
