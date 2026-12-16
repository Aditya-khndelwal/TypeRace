/**
 * Pure achievement evaluator for a racer's profile KPIs.
 */
export function evaluateAchievements(kpis = {}) {
  const races = Number(kpis.races) || 0;
  const bestWpm = Number(kpis.bestWpm) || 0;
  const avgWpm = Number(kpis.avgWpm) || 0;
  const avgAcc = Number(kpis.avgAcc) || 0;

  return [
    {
      id: 'first-race',
      title: 'Starting Grid',
      desc: 'Complete 1 verified race',
      icon: '🏁',
      unlocked: races >= 1,
    },
    {
      id: 'veteran',
      title: '10-Race Veteran',
      desc: 'Complete 10+ verified races',
      icon: '🔥',
      unlocked: races >= 10,
    },
    {
      id: 'speed-80',
      title: 'Apex Sprinter',
      desc: 'Reach 80+ Best WPM',
      icon: '⚡',
      unlocked: bestWpm >= 80,
    },
    {
      id: 'century-100',
      title: 'Century Club',
      desc: 'Reach 100+ Best WPM',
      icon: '🏆',
      unlocked: bestWpm >= 100,
    },
    {
      id: 'sniper-97',
      title: 'Precision Sniper',
      desc: 'Maintain 97%+ average accuracy',
      icon: '🎯',
      unlocked: races >= 1 && avgAcc >= 97,
    },
    {
      id: 'consistent-70',
      title: 'Consistent Pace',
      desc: 'Maintain 70+ average WPM',
      icon: '🚀',
      unlocked: races >= 3 && avgWpm >= 70,
    },
  ];
}
