'use client';

import { ReactNode, useState } from 'react';

interface HoverHintProps {
  text: string;
  children: ReactNode;
}

export default function HoverHint({ text, children }: HoverHintProps) {
  const [show, setShow] = useState(false);

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && (
        <div className="absolute z-10 left-1/2 -translate-x-1/2 mt-2 px-3 py-1 rounded bg-gray-800 text-white text-xs whitespace-nowrap shadow-lg">
          {text}
        </div>
      )}
    </div>
  );
}
