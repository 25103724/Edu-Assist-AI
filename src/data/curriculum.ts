export interface SubjectCatalogItem {
  id: string;
  name: string;
  description: string;
  topics: string[];
  sampleQuestion: string;
}

export const SUBJECT_CATALOG: SubjectCatalogItem[] = [
  {
    id: 'mathematics',
    name: 'Mathematics',
    description: 'Algebra, geometry, fractions, probability, and calculus basics.',
    topics: [
      'Linear Equations',
      'Quadratic Equations',
      'Fractions and Ratios',
      'Pythagorean Theorem',
      'Probability Basics',
    ],
    sampleQuestion: 'Can you explain how to solve a linear equation like 3x + 5 = 20 step by step?',
  },
  {
    id: 'biology',
    name: 'Biology',
    description: 'Cells, genetics, ecosystems, and human body systems.',
    topics: [
      'Photosynthesis',
      'Cell Structure and Organelles',
      'DNA and Inheritance',
      'Ecosystems and Food Webs',
      'Human Respiratory System',
    ],
    sampleQuestion: 'How does photosynthesis turn sunlight into food for plants in simple terms?',
  },
  {
    id: 'physics',
    name: 'Physics',
    description: 'Motion, forces, energy, waves, and electricity.',
    topics: [
      "Newton's Laws of Motion",
      'Kinetic and Potential Energy',
      'Simple Electric Circuits',
      'Waves and Sound',
      'Gravity and Orbits',
    ],
    sampleQuestion: "What is the difference between speed and velocity with a real-life example?",
  },
  {
    id: 'chemistry',
    name: 'Chemistry',
    description: 'Atoms, chemical reactions, states of matter, and the periodic table.',
    topics: [
      'Atoms and Molecules',
      'The Periodic Table',
      'Acids, Bases, and pH',
      'Chemical vs Physical Changes',
      'Balancing Chemical Equations',
    ],
    sampleQuestion: 'Why do atoms form chemical bonds, and what is the difference between ionic and covalent bonds?',
  },
  {
    id: 'computer-science',
    name: 'Computer Science',
    description: 'Programming logic, algorithms, data structures, and web basics.',
    topics: [
      'Variables and Data Types',
      'Loops and Conditionals',
      'How the Internet Works',
      'Binary Numbers',
      'Sorting Algorithms',
    ],
    sampleQuestion: 'How do computers represent letters and numbers using only 0s and 1s?',
  },
  {
    id: 'history-civics',
    name: 'History & Civics',
    description: 'World history, civic institutions, and global sustainable development.',
    topics: [
      'The Industrial Revolution',
      'Ancient Civilizations',
      'Human Rights and Citizenship',
      'UN Sustainable Development Goals',
      'The Scientific Revolution',
    ],
    sampleQuestion: 'What were the main causes of the Industrial Revolution and how did it change daily life?',
  },
  {
    id: 'literature-writing',
    name: 'English & Writing',
    description: 'Reading comprehension, essay structure, grammar, and literary devices.',
    topics: [
      'Writing a Clear Thesis Statement',
      'Metaphor vs Simile',
      'Paragraph Structure (PEEL)',
      'Active vs Passive Voice',
      'Summarizing Non-Fiction Texts',
    ],
    sampleQuestion: 'How do I write a strong thesis statement for a persuasive essay?',
  },
];

export const SUBJECT_NAMES: string[] = SUBJECT_CATALOG.map((item) => item.name);
