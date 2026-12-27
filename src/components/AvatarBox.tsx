import React, { useState } from 'react';
import { Camera } from 'lucide-react';
import { DEPARTMENT_META, getInitials } from '../data/defaultOrg';
import type { DepartmentKey, PhotoShape } from '../types/org';

interface AvatarBoxProps {
  name: string;
  title?: string;
  department: DepartmentKey;
  isVacant?: boolean;
  photoSrc?: string;
  shape?: PhotoShape;
  focusX?: number;
  focusY?: number;
  zoom?: number;
  size?: number;
  interactiveUpload?: boolean;
  forestStyle?: boolean;
  onQuickUpload?: () => void;
}

export const AvatarBox: React.FC<AvatarBoxProps> = ({
  name,
  title,
  department,
  isVacant = false,
  photoSrc,
  shape = 'circle',
  focusX = 50,
  focusY = 35,
  zoom = 1,
  size = 42,
  interactiveUpload = false,
  forestStyle = false,
  onQuickUpload,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const dept = DEPARTMENT_META[department];

  const shapeClass = forestStyle
    ? 'rounded-[10px]'
    : shape === 'square'
    ? 'rounded-[4px]'
    : shape === 'rounded'
    ? 'rounded-[10px]'
    : 'rounded-full';

  const showImg = Boolean(photoSrc) && !imgFailed;

  const handleClick = (e: React.MouseEvent) => {
    if (!interactiveUpload || !onQuickUpload) return;
    e.stopPropagation();
    onQuickUpload();
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: isVacant
          ? '#FEF2F2'
          : forestStyle
          ? '#1B652E'
          : undefined,
      }}
      className={`relative shrink-0 overflow-hidden border ${shapeClass} ${
        isVacant
          ? 'border-red-300 bg-red-50 text-red-700'
          : forestStyle
          ? 'border-[#1B652E]/20'
          : 'border-slate-200'
      } ${interactiveUpload ? 'group/avatar cursor-pointer' : ''}`}
      onClick={handleClick}
      role={interactiveUpload ? 'button' : undefined}
      tabIndex={interactiveUpload ? 0 : undefined}
      title={interactiveUpload ? 'Click to upload or change photo' : undefined}
      aria-label={interactiveUpload ? `Upload photo for ${name || title || 'role'}` : undefined}
      onKeyDown={(e) => {
        if (interactiveUpload && onQuickUpload && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.stopPropagation();
          onQuickUpload();
        }
      }}
    >
      {showImg ? (
        <img
          src={photoSrc}
          alt={name || title || 'Employee portrait'}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover select-none"
          style={{
            objectPosition: `${focusX}% ${focusY}%`,
            transform: zoom !== 1 ? `scale(${zoom})` : undefined,
            transformOrigin: `${focusX}% ${focusY}%`,
          }}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center font-semibold select-none"
          style={{
            backgroundColor: isVacant
              ? '#FEF2F2'
              : forestStyle
              ? '#1B652E'
              : dept.softBg,
            color: isVacant ? '#B91C1C' : forestStyle ? '#FFFFFF' : dept.text,
            fontSize: Math.max(12, Math.round(size * 0.3)),
            fontFamily: 'var(--font-display)',
          }}
        >
          {getInitials(name, title)}
        </div>
      )}

      {interactiveUpload && (
        <span className="no-print pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/50 text-white opacity-0 transition-opacity duration-150 group-hover/avatar:opacity-100">
          <Camera className="h-4 w-4" />
        </span>
      )}
    </div>
  );
};
