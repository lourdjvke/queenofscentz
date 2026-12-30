import { useState } from 'react';
import { Heart } from 'lucide-react';

interface HeartButtonProps {
  liked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  withCircle?: boolean;
  className?: string;
}

/**
 * Peachy-red (#F0645C) wishlist heart with a juicy pop bounce animation on toggle.
 * Stops event propagation so pressing the heart never squishes or presses the parent card.
 */
export function HeartButton({
  liked,
  onToggle,
  ariaLabel,
  withCircle = false,
  className = '',
}: HeartButtonProps) {
  const [popKey, setPopKey] = useState(0);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setPopKey((k) => k + 1);
    onToggle();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      aria-pressed={liked}
      className={`inline-flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0645C] ${
        withCircle ? 'w-8 h-8 rounded-full bg-[#F6F6F6]' : 'w-7 h-7 rounded-full'
      } ${className}`}
    >
      <span
        key={popKey}
        className={popKey > 0 ? 'heart-pop inline-flex' : 'inline-flex'}
      >
        <Heart
          className={`w-[17px] h-[17px] transition-colors duration-200 ${
            liked ? 'fill-[#F0645C] text-[#F0645C]' : 'text-[#888888]'
          }`}
          strokeWidth={1.9}
        />
      </span>
    </button>
  );
}
