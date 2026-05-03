import { useState, useEffect, useCallback } from "react";

const STREAK_KEY = "pl_streak";
const GOAL_KEY = "pl_goal";
const LAST_WORDS_KEY = "pl_last_words";

interface StreakData {
  streak: number;
  lastActiveDate: string;
}

interface GoalData {
  date: string;
  wordsViewed: number;
  lessonsCompleted: number;
  complete: boolean;
}

interface LastWords {
  date: string;
  words: Array<{ en: string; zh: string }>;
  count: number;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function useStreak() {
  const [streak, setStreak] = useState(0);
  const [goalData, setGoalData] = useState<GoalData>({
    date: todayStr(),
    wordsViewed: 0,
    lessonsCompleted: 0,
    complete: false,
  });
  const [lastWords, setLastWords] = useState<LastWords | null>(null);

  useEffect(() => {
    const today = todayStr();
    const yesterday = yesterdayStr();

    const rawStreak = localStorage.getItem(STREAK_KEY);
    const streakData: StreakData = rawStreak
      ? JSON.parse(rawStreak)
      : { streak: 0, lastActiveDate: "" };

    let computedStreak = streakData.streak;
    if (
      streakData.lastActiveDate !== today &&
      streakData.lastActiveDate !== yesterday &&
      streakData.lastActiveDate !== ""
    ) {
      computedStreak = 0;
    }
    setStreak(computedStreak);

    const rawGoal = localStorage.getItem(GOAL_KEY);
    if (rawGoal) {
      const gd: GoalData = JSON.parse(rawGoal);
      if (gd.date === today) {
        setGoalData(gd);
      } else {
        const fresh: GoalData = { date: today, wordsViewed: 0, lessonsCompleted: 0, complete: false };
        setGoalData(fresh);
        localStorage.setItem(GOAL_KEY, JSON.stringify(fresh));
      }
    }

    const rawLast = localStorage.getItem(LAST_WORDS_KEY);
    if (rawLast) {
      const lw: LastWords = JSON.parse(rawLast);
      if (lw.date !== today) {
        setLastWords(lw);
      }
    }
  }, []);

  const recordActivity = useCallback(() => {
    const today = todayStr();
    const yesterday = yesterdayStr();
    const raw = localStorage.getItem(STREAK_KEY);
    const data: StreakData = raw ? JSON.parse(raw) : { streak: 0, lastActiveDate: "" };

    if (data.lastActiveDate !== today) {
      const newStreak =
        data.lastActiveDate === yesterday || data.lastActiveDate === ""
          ? data.streak + 1
          : 1;
      const updated: StreakData = { streak: newStreak, lastActiveDate: today };
      localStorage.setItem(STREAK_KEY, JSON.stringify(updated));
      setStreak(newStreak);
    }
  }, []);

  const recordWordViewed = useCallback(() => {
    const today = todayStr();
    const raw = localStorage.getItem(GOAL_KEY);
    const gd: GoalData = raw
      ? JSON.parse(raw)
      : { date: today, wordsViewed: 0, lessonsCompleted: 0, complete: false };

    const base = gd.date === today ? gd : { date: today, wordsViewed: 0, lessonsCompleted: 0, complete: false };
    const updated: GoalData = { ...base, wordsViewed: base.wordsViewed + 1 };
    updated.complete = updated.wordsViewed >= 5 || updated.lessonsCompleted >= 1;
    localStorage.setItem(GOAL_KEY, JSON.stringify(updated));
    setGoalData(updated);
    recordActivity();
  }, [recordActivity]);

  const recordLessonCompleted = useCallback(() => {
    const today = todayStr();
    const raw = localStorage.getItem(GOAL_KEY);
    const gd: GoalData = raw
      ? JSON.parse(raw)
      : { date: today, wordsViewed: 0, lessonsCompleted: 0, complete: false };

    const base = gd.date === today ? gd : { date: today, wordsViewed: 0, lessonsCompleted: 0, complete: false };
    const updated: GoalData = { ...base, lessonsCompleted: base.lessonsCompleted + 1 };
    updated.complete = true;
    localStorage.setItem(GOAL_KEY, JSON.stringify(updated));
    setGoalData(updated);
    recordActivity();
  }, [recordActivity]);

  const saveLastWords = useCallback((words: Array<{ en: string; zh: string }>, count: number) => {
    const lw: LastWords = { date: todayStr(), words: words.slice(0, 3), count };
    localStorage.setItem(LAST_WORDS_KEY, JSON.stringify(lw));
  }, []);

  const dismissLastWords = useCallback(() => {
    setLastWords(null);
  }, []);

  const goalProgress = Math.min(
    100,
    goalData.lessonsCompleted >= 1 ? 100 : Math.round((goalData.wordsViewed / 5) * 100)
  );

  return {
    streak,
    goalData,
    goalProgress,
    goalComplete: goalData.complete,
    lastWords,
    recordActivity,
    recordWordViewed,
    recordLessonCompleted,
    saveLastWords,
    dismissLastWords,
  };
}
