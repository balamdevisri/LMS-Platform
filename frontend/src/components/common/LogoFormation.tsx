import React from 'react';

const PIECES = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 't1', 't2', 't3', 't4', 'ks', 'ka', 'up', 'tl'];

/** The KaizenQ logo building itself, on repeat. Pieces and motion are styled in index.html. */
export const LogoFormation: React.FC = () => (
  <div className="kqf-form kqf-loop" aria-hidden="true">
    {PIECES.map((piece) => (
      <i key={piece} className={`kqf-p kqf-${piece}`} />
    ))}
  </div>
);
