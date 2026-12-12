export const TOPIC_TAXONOMY = [
  {
    id: 'llms',
    label: 'LLMs & Foundation Models',
    short: 'LLMs',
    color: '#2563eb',
    keywords: [
      'large language model',
      'llm',
      'foundation model',
      'instruction tuning',
      'in-context learning',
      'pretraining',
      'fine-tuning',
      'fine tuning',
      'language model',
      'scaling law',
      'parameter-efficient',
      'lora',
      'adapter',
      'prompt tuning',
      'mixture of experts',
      'moe',
    ],
  },
  {
    id: 'agents_tools',
    label: 'Agents & Tool Use',
    short: 'Agents',
    color: '#0f766e',
    keywords: [
      'agent',
      'agents',
      'tool use',
      'tool-use',
      'function calling',
      'web agent',
      'autonomous',
      'planning agent',
      'workflow',
      'environment interaction',
      'computer use',
      'multi-agent',
      'multiagent',
      'self-improvement',
      'code agent',
    ],
  },
  {
    id: 'retrieval_knowledge',
    label: 'Retrieval & Knowledge',
    short: 'Retrieval',
    color: '#0891b2',
    keywords: [
      'retrieval',
      'rag',
      'retrieval-augmented',
      'knowledge graph',
      'knowledge base',
      'open-domain question answering',
      'open domain question answering',
      'search',
      'indexing',
      'document ranking',
      'reranking',
      'memory',
      'external knowledge',
    ],
  },
  {
    id: 'multimodal',
    label: 'Multimodal & Vision-Language',
    short: 'Multimodal',
    color: '#7c3aed',
    keywords: [
      'multimodal',
      'multi-modal',
      'vision-language',
      'vision language',
      'vlm',
      'image-text',
      'image text',
      'video-language',
      'video language',
      'visual question answering',
      'vqa',
      'image caption',
      'captioning',
      'text-to-image',
      'text to image',
      'cross-modal',
      'cross modal',
    ],
  },
  {
    id: 'reasoning',
    label: 'Reasoning & Planning',
    short: 'Reasoning',
    color: '#9333ea',
    keywords: [
      'reasoning',
      'chain-of-thought',
      'chain of thought',
      'mathematical reasoning',
      'logical reasoning',
      'planning',
      'program synthesis',
      'code generation',
      'theorem proving',
      'symbolic',
      'compositional',
      'step-by-step',
      'deduction',
      'problem solving',
    ],
  },
  {
    id: 'evaluation',
    label: 'Evaluation & Benchmarks',
    short: 'Evaluation',
    color: '#4f46e5',
    keywords: [
      'evaluation',
      'benchmark',
      'leaderboard',
      'metric',
      'human evaluation',
      'automatic evaluation',
      'dataset',
      'test set',
      'generalization',
      'robustness',
      'assessment',
      'red teaming',
      'leader board',
    ],
  },
  {
    id: 'alignment_safety',
    label: 'Alignment, Safety & Trust',
    short: 'Safety',
    color: '#dc2626',
    keywords: [
      'alignment',
      'safety',
      'trustworthy',
      'hallucination',
      'toxicity',
      'bias',
      'fairness',
      'privacy',
      'security',
      'jailbreak',
      'red-team',
      'red team',
      'misinformation',
      'watermark',
      'calibration',
      'uncertainty',
      'constitutional',
      'rlhf',
      'preference learning',
    ],
  },
  {
    id: 'efficient_ai',
    label: 'Efficient AI & Systems',
    short: 'Efficiency',
    color: '#16a34a',
    keywords: [
      'efficient',
      'efficiency',
      'compression',
      'quantization',
      'distillation',
      'pruning',
      'sparsity',
      'latency',
      'throughput',
      'serving',
      'inference',
      'hardware',
      'edge',
      'low-resource',
      'low resource',
      'memory efficient',
      'energy',
    ],
  },
  {
    id: 'generative_models',
    label: 'Generative Models',
    short: 'Generative',
    color: '#db2777',
    keywords: [
      'generative',
      'diffusion',
      'score-based',
      'score based',
      'gan',
      'vae',
      'flow matching',
      'normalizing flow',
      'text-to-speech',
      'text to speech',
      'image generation',
      'video generation',
      'audio generation',
      'synthesis',
      'denoising',
    ],
  },
  {
    id: 'rl_robotics',
    label: 'RL, Robotics & Control',
    short: 'RL & robotics',
    color: '#ea580c',
    keywords: [
      'reinforcement learning',
      'rl',
      'robot',
      'robotics',
      'control',
      'policy optimization',
      'imitation learning',
      'offline rl',
      'online rl',
      'reward model',
      'humanoid',
      'navigation',
      'embodied',
      'manipulation',
    ],
  },
  {
    id: 'nlp_core',
    label: 'Core NLP Tasks',
    short: 'Core NLP',
    color: '#d97706',
    keywords: [
      'machine translation',
      'translation',
      'summarization',
      'information extraction',
      'named entity recognition',
      'ner',
      'parsing',
      'semantic parsing',
      'dialogue',
      'dialog',
      'question answering',
      'sentiment',
      'text classification',
      'natural language inference',
      'nli',
      'coreference',
      'stance detection',
    ],
  },
  {
    id: 'multilingual',
    label: 'Multilingual & Low-Resource',
    short: 'Multilingual',
    color: '#65a30d',
    keywords: [
      'multilingual',
      'cross-lingual',
      'cross lingual',
      'low-resource language',
      'low resource language',
      'machine translation',
      'code-switching',
      'code switching',
      'language diversity',
      'typology',
      'morphology',
      'dialect',
      'under-resourced',
      'under resourced',
    ],
  },
  {
    id: 'speech_audio',
    label: 'Speech & Audio',
    short: 'Speech',
    color: '#0284c7',
    keywords: [
      'speech',
      'audio',
      'asr',
      'automatic speech recognition',
      'speaker',
      'text-to-speech',
      'text to speech',
      'tts',
      'voice',
      'sound',
      'music',
      'acoustic',
      'spoken language',
      'speech translation',
    ],
  },
  {
    id: 'data_synthetic',
    label: 'Data, Annotation & Synthetic Data',
    short: 'Data',
    color: '#c2410c',
    keywords: [
      'synthetic data',
      'data augmentation',
      'annotation',
      'labeling',
      'data curation',
      'data quality',
      'corpus',
      'dataset construction',
      'self-training',
      'weak supervision',
      'active learning',
      'data selection',
      'preference data',
    ],
  },
  {
    id: 'interpretability',
    label: 'Interpretability & Analysis',
    short: 'Interpretability',
    color: '#be123c',
    keywords: [
      'interpretability',
      'explainability',
      'explainable',
      'mechanistic',
      'attribution',
      'probing',
      'analysis',
      'representation',
      'circuits',
      'causal tracing',
      'feature attribution',
      'transparency',
    ],
  },
  {
    id: 'optimization_theory',
    label: 'Optimization & Theory',
    short: 'Theory',
    color: '#475569',
    keywords: [
      'optimization',
      'optimizer',
      'theory',
      'generalization bound',
      'convergence',
      'gradient',
      'stochastic',
      'bayesian',
      'causal',
      'probabilistic',
      'kernel',
      'loss landscape',
      'sample complexity',
      'learning theory',
    ],
  },
  {
    id: 'domain_science',
    label: 'Domain AI & Science',
    short: 'Science',
    color: '#0d9488',
    keywords: [
      'healthcare',
      'medical',
      'clinical',
      'biology',
      'protein',
      'chemistry',
      'drug',
      'molecule',
      'science',
      'climate',
      'education',
      'legal',
      'finance',
      'eeg',
      'time-series',
      'time series',
    ],
  },
  {
    id: 'other',
    label: 'Other / General Methods',
    short: 'Other',
    color: '#64748b',
    keywords: [],
  },
];

const entityMap = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '-',
  mdash: '-',
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
};

export function decodeHtml(value = '') {
  return String(value)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (_, entity) => {
      const lower = entity.toLowerCase();
      if (lower.startsWith('#x')) return String.fromCodePoint(Number.parseInt(lower.slice(2), 16));
      if (lower.startsWith('#')) return String.fromCodePoint(Number.parseInt(lower.slice(1), 10));
      return entityMap[lower] ?? `&${entity};`;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function phrasePattern(phrase) {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'gi');
}

// Patterns are compiled once; classifying the full corpus runs each of them against every paper.
const COMPILED_TOPICS = TOPIC_TAXONOMY.filter((topic) => topic.id !== 'other').map((topic) => ({
  topic,
  patterns: topic.keywords.map(phrasePattern),
}));

function countMatches(text, pattern) {
  if (!text) return 0;
  pattern.lastIndex = 0;
  let count = 0;
  while (pattern.exec(text)) count += 1;
  return count;
}

export function classifyPaper(paper) {
  const title = `${paper.title ?? ''}`.toLowerCase();
  const abstract = `${paper.abstract ?? ''}`.toLowerCase();
  const keywords = (paper.keywords ?? []).join(' ').toLowerCase();
  const scores = COMPILED_TOPICS.map(({ topic, patterns }) => {
    const score = patterns.reduce((sum, pattern) => {
      return (
        sum +
        countMatches(title, pattern) * 5 +
        countMatches(keywords, pattern) * 4 +
        countMatches(abstract, pattern) * 1
      );
    }, 0);
    return { id: topic.id, label: topic.label, color: topic.color, score };
  });

  const ranked = scores.filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
  const primary = ranked[0] ?? TOPIC_TAXONOMY.find((topic) => topic.id === 'other');
  const secondary = ranked.slice(1, 4).filter((item) => item.score >= Math.max(2, primary.score * 0.35));

  return {
    primaryCategory: primary.id,
    categoryScores: ranked.slice(0, 5),
    categories: [primary.id, ...secondary.map((item) => item.id)],
  };
}

export function getTopic(topicId) {
  return TOPIC_TAXONOMY.find((topic) => topic.id === topicId) ?? TOPIC_TAXONOMY.at(-1);
}
