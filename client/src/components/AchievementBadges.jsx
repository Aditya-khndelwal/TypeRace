import React, { useMemo } from 'react';
import { evaluateAchievements } from '../utils/achievements.js';

export default function AchievementBadges({ kpis = {} }) {
  const badges = useMemo(() => evaluateAchievements(kpis), [kpis]);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <section
      aria-label="Achievements"
      className="rounded-xl bg-surface border border-pending/20 p-5 space-y-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-correct">Achievements</h2>
        <span className="text-xs font-mono text-accent">
          {unlockedCount}/{badges.length} unlocked
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {badges.map((badge) => (
          <div
            key={badge.id}
            data-unlocked={badge.unlocked ? 'true' : 'false'}
            className={`rounded-lg border p-3 flex items-start gap-2.5 transition ${
              badge.unlocked
                ? 'border-accent/50 bg-accent/10 text-correct'
                : 'border-pending/15 bg-background/40 text-pending opacity-55'
            }`}
          >
            <span className="text-lg leading-none" aria-hidden="true">
              {badge.icon}
            </span>
            <div className="min-w-0">
              <div className={`text-xs font-bold ${badge.unlocked ? 'text-accent' : 'text-pending'}`}>
                {badge.title}
              </div>
              <div className="text-[11px] text-pending mt-0.5">{badge.desc}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
