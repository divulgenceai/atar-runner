export const LEVELS = [
  {
    id: 1,
    name: "Assessment and Tests Y11",
    description: "Warm up with quizzes, class tasks, and the first wave of distractions.",
    markPhase: "Assessment Marks",
    atarCap: 18,
    distanceGoal: 5200,
    speed: 340,
  },
  {
    id: 2,
    name: "Pre-Lims",
    description: "Unlock Extension boosters and start turning marks into serious momentum.",
    markPhase: "Pre-Lim Marks",
    atarCap: 36,
    distanceGoal: 6100,
    speed: 370,
  },
  {
    id: 3,
    name: "Y12 Assessments and Tests",
    description: "Longer lanes, tighter dodges, and bigger score opportunities.",
    markPhase: "School Assessment Marks",
    atarCap: 58,
    distanceGoal: 7000,
    speed: 400,
  },
  {
    id: 4,
    name: "Trials",
    description: "Slide under panic essays and protect your score under pressure.",
    markPhase: "Trial Marks",
    atarCap: 82,
    distanceGoal: 7900,
    speed: 435,
  },
  {
    id: 5,
    name: "HSC",
    description: "The final push to 99.95, where every bonus and dodge matters.",
    markPhase: "ATAR",
    atarCap: 99.95,
    distanceGoal: 9000,
    speed: 470,
  },
];

export const ALL_BOOSTERS = [
  {
    id: "mathExt2",
    name: "Math Extension 2",
    symbol: "M2",
    multiplier: 1.35,
    levelDistance: 320,
    description: "A strong score multiplier for clean collecting.",
  },
  {
    id: "englishExt2",
    name: "English Extension 2",
    symbol: "E2",
    multiplier: 1.28,
    levelDistance: 820,
    description: "Turns essays and notes into higher value pickups.",
  },
  {
    id: "chemDepth",
    name: "Chemistry Depth Study",
    symbol: "CH",
    multiplier: 1.16,
    levelDistance: 1320,
    description: "A smaller multiplier that stacks with the extensions.",
  },
];

export const UNIS = [
  { id: "harbour", name: "Harbour City Institute", atarRequired: 62, scoreRequired: 6500, scoreCost: 900, difficulty: 2 },
  { id: "southern", name: "Southern Lantern University", atarRequired: 68, scoreRequired: 7600, scoreCost: 1100, difficulty: 3 },
  { id: "metro", name: "Metro Applied College", atarRequired: 72, scoreRequired: 8600, scoreCost: 1300, difficulty: 4 },
  { id: "riverbend", name: "Riverbend Tech University", atarRequired: 78, scoreRequired: 9800, scoreCost: 1600, difficulty: 5 },
  { id: "summit", name: "Summit Biomedical School", atarRequired: 84, scoreRequired: 11200, scoreCost: 2100, difficulty: 6 },
  { id: "aurora", name: "Aurora Law Academy", atarRequired: 90, scoreRequired: 12800, scoreCost: 2600, difficulty: 7 },
  { id: "atlas", name: "Atlas Engineering Conservatorium", atarRequired: 94, scoreRequired: 14600, scoreCost: 3300, difficulty: 7 },
  { id: "eclipse", name: "Eclipse Scholars University", atarRequired: 97.5, scoreRequired: 16800, scoreCost: 4300, difficulty: 8 },
  { id: "northstar", name: "Northstar Medicine Guild", atarRequired: 99.2, scoreRequired: 19500, scoreCost: 5600, difficulty: 9 },
  { id: "zenith", name: "Zenith Honours Institute", atarRequired: 99.95, scoreRequired: 23000, scoreCost: 7200, difficulty: 10 },
];

export const createInitialSave = () => ({
  score: 0,
  bestScore: 0,
  atar: 0,
  highestAtar: 0,
  highestUnlockedLevel: 1,
  completedLevels: [],
  unlockedBoosters: [],
  acceptedUnis: [],
  victory: false,
  favoriteCharacter: 5,
});

export const getLevelCap = (levelId) => LEVELS.find((level) => level.id === levelId)?.atarCap ?? 99.95;

export const calculateAtar = (score, cap) => {
  if (score <= 0) return 0;
  const raw = 10 * Math.pow(score / 400, 0.46);
  const highEndFriction = 1 - Math.max(0, raw - 62) / 250;
  return Math.min(99.95, cap, Math.max(0, raw * Math.max(0.58, highEndFriction)));
};

export const getMarkPhase = (level, score) => {
  const current = LEVELS.find((entry) => entry.id === level) ?? LEVELS[0];
  const atar = calculateAtar(score, current.atarCap);
  return {
    name: current.markPhase,
    progress: current.atarCap === 0 ? 0 : atar / current.atarCap,
  };
};

export const formatAtar = (atar) => (atar >= 99.95 ? "99.95" : atar.toFixed(2));

export const calculatePrestigeMultiplier = (acceptedIds) => {
  const difficulty = acceptedIds.reduce((total, id) => total + (UNIS.find((uni) => uni.id === id)?.difficulty ?? 0), 0);
  return 1 + acceptedIds.length * 0.08 + difficulty * 0.025;
};
