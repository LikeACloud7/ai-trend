// Topic taxonomy: twelve fields, each split into the topics people actually browse by.
//
// `any` phrases count wherever they appear. `title` phrases are too common in abstracts ("we release a
// benchmark", "robust to noise") to say what a paper is about, so they count in titles and keywords only.
// Matching ignores case, treats hyphens as spaces and accepts plurals: "large language model" also finds
// "Large Language Models". A trailing * matches any ending ("jailbreak*" finds "jailbreaking").

export const FIELDS = [
  {
    id: 'llm',
    label: 'Language Models',
    topics: [
      { id: 'pretraining', label: 'Pretraining & Scaling', any: ['pretraining data', 'language model pretraining', 'llm pretraining', 'llm pre training', 'language model pre training', 'scaling law', 'tokenizer', 'tokenization', 'byte level', 'continual pretraining', 'mid training', 'pretraining corpus', 'pre training data'], title: ['pretraining', 'pre training', 'pretrained language model', 'open language model', 'technical report', 'scaling'] },
      { id: 'architecture', label: 'Architectures & Attention', any: ['mixture of experts', 'moe', 'state space model', 'mamba', 'linear attention', 'sparse attention', 'positional encoding', 'position embedding', 'rotary', 'rope', 'recurrent neural network', 'rnn', 'residual connection', 'hyper connection', 'looped transformer', 'spiking neural network'], title: ['transformer', 'attention', 'softmax', 'recurrent', 'normalization', 'layer norm', 'spiking'] },
      { id: 'finetuning', label: 'Fine-tuning & Merging', any: ['lora', 'low rank adaptation', 'parameter efficient', 'peft', 'instruction tuning', 'supervised fine tuning', 'model merging', 'task arithmetic', 'task vector', 'prompt tuning', 'prefix tuning'], title: ['fine tuning', 'finetuning', 'fine tune', 'finetune', 'adapter', 'instruction following', 'merging'] },
      { id: 'posttraining', label: 'RLHF & Preference Learning', any: ['rlhf', 'reinforcement learning from human feedback', 'human feedback', 'preference optimization', 'dpo', 'preference learning', 'reward modeling', 'reward hacking', 'rlaif', 'llm alignment', 'pluralistic alignment', 'preference data', 'on policy distillation', 'constitutional ai'], title: ['reward model', 'post training', 'preference', 'human preference', 'value alignment', 'language model alignment', 'aligning', 'llm alignment'] },
      { id: 'incontext', label: 'Prompting & In-context Learning', any: ['in context learning', 'prompt engineering', 'prompt optimization', 'few shot prompting', 'in context example', 'automatic prompt'], title: ['prompting', 'prompt', 'in context', 'demonstration selection'] },
      { id: 'longcontext', label: 'Long Context & Memory', any: ['long context', 'context window', 'context length', 'long document', 'long term memory', 'agent memory', 'context compression', 'memory augmented', 'context extension', 'episodic memory', 'needle in a haystack'], title: ['memory', 'ultra long', 'context management', 'context engineering'] },
      { id: 'diffusionlm', label: 'Diffusion Language Models', any: ['diffusion language model', 'masked diffusion', 'discrete diffusion', 'diffusion llm', 'dllm', 'diffusion large language model'], title: [] },
    ],
  },
  {
    id: 'agents',
    label: 'Reasoning & Agents',
    topics: [
      { id: 'reasoning', label: 'LLM Reasoning', any: ['chain of thought', 'cot', 'reasoning model', 'llm reasoning', 'test time scaling', 'test time compute', 'grpo', 'rlvr', 'process reward', 'long cot', 'reasoning trace', 'overthinking', 'multi step reasoning', 'logical reasoning', 'reasoning capability', 'verifiable reward', 'self correction', 'reasoning chain', 'commonsense reasoning', 'latent reasoning'], title: ['reasoning', 'reasoner', 'thinking', 'self consistency', 'deduction', 'think'] },
      { id: 'math', label: 'Math & Theorem Proving', any: ['mathematical reasoning', 'math reasoning', 'theorem proving', 'theorem prover', 'autoformalization', 'math word problem', 'gsm8k', 'olympiad', 'formal proof', 'lean 4', 'formal mathematics', 'aime'], title: ['math', 'mathematical', 'mathematics', 'geometry problem', 'arithmetic'] },
      { id: 'code', label: 'Code & Software', any: ['code generation', 'program synthesis', 'code llm', 'software engineering', 'swe bench', 'text to sql', 'code completion', 'program repair', 'coding agent', 'unit test', 'code model', 'kernel generation', 'verilog', 'rtl', 'vulnerability detection', 'code review'], title: ['code', 'coding', 'programming', 'sql', 'software', 'program', 'repository'] },
      { id: 'agent', label: 'LLM Agents & Tool Use', any: ['llm agent', 'language agent', 'tool use', 'tool calling', 'function calling', 'agentic', 'autonomous agent', 'language model agent', 'deep research', 'tool learning', 'ai agent', 'model context protocol', 'mcp', 'agent framework', 'llm based agent', 'tool augmented'], title: ['agent', 'tool', 'workflow'] },
      { id: 'webagent', label: 'Web & GUI Agents', any: ['web agent', 'gui agent', 'computer use', 'web navigation', 'mobile agent', 'gui grounding', 'webarena', 'osworld', 'browser agent', 'computer using'], title: ['gui', 'web browsing', 'browsing'] },
      { id: 'multiagent', label: 'Multi-agent Systems', any: ['multi agent system', 'multi agent debate', 'multi agent collaboration', 'multi agent framework', 'multi agent llm', 'llm based multi agent', 'agent society', 'multi agent reinforcement learning', 'marl', 'multi agent'], title: ['multiagent'] },
    ],
  },
  {
    id: 'retrieval',
    label: 'Retrieval & Knowledge',
    topics: [
      { id: 'rag', label: 'RAG', any: ['retrieval augmented', 'rag', 'graphrag', 'agentic search', 'search agent', 'retrieval augmentation'], title: [] },
      { id: 'search', label: 'Search & Ranking', any: ['information retrieval', 'dense retrieval', 'reranking', 'reranker', 're ranking', 'document retrieval', 'passage retrieval', 'text embedding', 'sentence embedding', 'learning to rank', 'dense retriever', 'query rewriting', 'embedding model', 'nearest neighbor search', 'vector search', 'late interaction'], title: ['retrieval', 'retriever', 'ranking', 'search engine', 'query'] },
      { id: 'recsys', label: 'Recommendation', any: ['recommender system', 'recommendation system', 'sequential recommendation', 'collaborative filtering', 'click through rate', 'ctr prediction', 'generative recommendation', 'user behavior modeling'], title: ['recommendation', 'recommender'] },
      { id: 'knowledge', label: 'Knowledge Graphs & Editing', any: ['knowledge graph', 'knowledge editing', 'model editing', 'knowledge base', 'entity linking', 'ontology', 'knowledge conflict', 'link prediction', 'factual knowledge', 'temporal knowledge'], title: ['knowledge', 'entity', 'wikipedia'] },
      { id: 'qa', label: 'Question Answering', any: ['question answering', 'multi hop question', 'open domain qa', 'reading comprehension', 'multi hop qa', 'question generation'], title: ['qa', 'question'] },
    ],
  },
  {
    id: 'safety',
    label: 'Safety & Interpretability',
    topics: [
      { id: 'jailbreak', label: 'Safety & Jailbreaks', any: ['jailbreak*', 'red teaming', 'red team', 'prompt injection', 'safety alignment', 'harmful content', 'harmful request', 'backdoor', 'refusal', 'ai safety', 'guardrail', 'llm safety', 'over refusal', 'ai control', 'scheming', 'deceptive alignment', 'sandbagging', 'data poisoning', 'poisoning attack', 'emergent misalignment'], title: ['safety', 'safe', 'harmful', 'attack', 'misalignment', 'deception', 'moderation'] },
      { id: 'hallucination', label: 'Hallucination & Factuality', any: ['hallucination', 'hallucinate', 'factuality', 'fact checking', 'misinformation', 'fact verification', 'claim verification', 'fake news', 'faithfulness', 'factual error', 'factual consistency'], title: ['factual', 'faithful', 'truthful', 'truthfulness', 'sycophancy'] },
      { id: 'fairness', label: 'Bias & Fairness', any: ['fairness', 'social bias', 'gender bias', 'stereotype', 'demographic parity', 'debiasing', 'group fairness', 'algorithmic fairness', 'political bias', 'cultural bias'], title: ['bias', 'fair', 'gender', 'equity', 'discrimination'] },
      { id: 'privacy', label: 'Privacy & Unlearning', any: ['differential privacy', 'differentially private', 'membership inference', 'unlearning', 'privacy preserving', 'federated learning', 'data leakage', 'memorization', 'watermark*', 'copyright', 'ai generated text detection', 'machine generated text', 'generated text detection', 'training data detection', 'model extraction', 'fingerprinting'], title: ['privacy', 'private', 'federated', 'ai generated', 'provenance'] },
      { id: 'interpretability', label: 'Interpretability', any: ['mechanistic interpretability', 'sparse autoencoder', 'interpretability', 'feature attribution', 'explainable ai', 'explainability', 'xai', 'probing classifier', 'linear probe', 'activation patching', 'activation steering', 'steering vector', 'attribution method', 'data attribution', 'shapley', 'superposition', 'influence function', 'concept bottleneck'], title: ['interpretable', 'mechanistic', 'circuit', 'probing', 'explanation', 'explaining', 'attribution', 'steering', 'interpreting', 'induction head'] },
      { id: 'uncertainty', label: 'Uncertainty & Calibration', any: ['uncertainty quantification', 'uncertainty estimation', 'conformal prediction', 'miscalibration', 'confidence estimation', 'conformal', 'selective prediction', 'epistemic uncertainty', 'overconfiden*', 'verbalized confidence', 'coverage guarantee'], title: ['uncertainty', 'calibration', 'calibrated', 'confidence', 'abstention'] },
      { id: 'robustness', label: 'Robustness & Generalization', any: ['out of distribution', 'ood', 'distribution shift', 'adversarial attack', 'adversarial training', 'adversarial example', 'adversarial robustness', 'domain generalization', 'domain adaptation', 'test time adaptation', 'spurious correlation', 'anomaly detection', 'noisy label', 'certified robustness'], title: ['robustness', 'robust', 'adversarial', 'domain shift'] },
    ],
  },
  {
    id: 'evaluation',
    label: 'Evaluation & Data',
    topics: [
      { id: 'benchmark', label: 'Benchmarks', any: ['comprehensive benchmark', 'new benchmark', 'novel benchmark', 'first benchmark', 'evaluation benchmark', 'benchmark for evaluating', 'leaderboard', 'benchmark contamination'], title: ['benchmark', 'benchmarking', 'bench', 'evaluating', 'arena', 'dataset for'] },
      { id: 'judge', label: 'LLM-as-a-Judge & Metrics', any: ['llm as a judge', 'llm judge', 'automatic evaluation', 'human evaluation', 'evaluation metric', 'judge model', 'llm evaluator', 'autorater', 'inter annotator agreement', 'annotator disagreement', 'item response theory'], title: ['judge', 'evaluator', 'evaluation', 'metric', 'annotator', 'annotation'] },
      { id: 'data', label: 'Data Curation & Synthesis', any: ['synthetic data', 'data selection', 'data curation', 'data synthesis', 'data augmentation', 'active learning', 'dataset distillation', 'data mixture', 'data quality', 'coreset', 'data pruning', 'data filtering', 'data valuation', 'weak supervision', 'model collapse'], title: ['corpus', 'dataset', 'data generation', 'data efficient', 'curriculum'] },
    ],
  },
  {
    id: 'nlp',
    label: 'NLP',
    topics: [
      { id: 'multilingual', label: 'Multilingual & Translation', any: ['machine translation', 'multilingual', 'cross lingual', 'crosslingual', 'low resource language', 'neural machine translation', 'code switching', 'code mixed', 'under resourced language', 'dialect', 'indic', 'african language', 'translation quality', 'transliteration'], title: ['translation', 'arabic', 'chinese', 'korean', 'japanese', 'hindi', 'african', 'cultural', 'culture', 'multicultural', 'vietnamese', 'indonesian', 'persian', 'low resource'] },
      { id: 'summarization', label: 'Summarization & Generation', any: ['summarization', 'long text generation', 'controlled text generation', 'controllable generation', 'story generation', 'creative writing', 'text simplification', 'paraphrase', 'paraphrasing', 'style transfer', 'long form generation', 'text rewriting', 'decoding strategy', 'data to text'], title: ['summary', 'writing', 'story', 'storytelling', 'narrative', 'poetry', 'humor', 'headline'] },
      { id: 'dialogue', label: 'Dialogue & Personalization', any: ['dialogue system', 'conversational agent', 'task oriented dialogue', 'role playing', 'persona', 'open domain dialogue', 'multi turn conversation', 'chatbot', 'user simulator', 'emotional support', 'multi turn dialogue', 'dialogue state tracking'], title: ['dialogue', 'dialog', 'conversation', 'conversational', 'personalized', 'personalization', 'multi turn', 'proactive', 'user simulation'] },
      { id: 'extraction', label: 'Information Extraction & Parsing', any: ['information extraction', 'named entity', 'relation extraction', 'event extraction', 'ner', 'semantic parsing', 'dependency parsing', 'constituency parsing', 'coreference', 'event detection', 'amr parsing', 'text classification', 'topic modeling', 'keyphrase', 'document level', 'structured output', 'sequence labeling'], title: ['extraction', 'parsing', 'parser', 'grammar', 'tagging', 'table'] },
      { id: 'social', label: 'Sentiment & Social Science', any: ['sentiment analysis', 'hate speech', 'stance detection', 'social media', 'computational social science', 'emotion recognition', 'toxicity', 'detoxification', 'offensive language', 'opinion', 'political', 'argument mining', 'propaganda', 'persuasion', 'social simulation', 'argumentation', 'sarcasm'], title: ['sentiment', 'stance', 'emotion', 'social', 'toxic', 'empathy', 'moral', 'human values', 'society', 'argument'] },
      { id: 'linguistics', label: 'Linguistics & Cognition', any: ['psycholinguistic*', 'linguistic theory', 'syntactic', 'morphology', 'morphological', 'phonology', 'language acquisition', 'surprisal', 'typology', 'typological', 'pragmatics', 'compositionality', 'word sense', 'lexical semantics', 'babylm', 'semantic change', 'discourse', 'theory of mind', 'reading time', 'historical linguistics'], title: ['linguistic', 'syntax', 'semantics', 'lexical', 'language change', 'metaphor', 'linguistics', 'human like', 'cognitive'] },
    ],
  },
  {
    id: 'multimodal',
    label: 'Multimodal & Speech',
    topics: [
      { id: 'vlm', label: 'Vision-Language Models', any: ['vision language model', 'vlm', 'multimodal large language model', 'mllm', 'multimodal llm', 'lvlm', 'large multimodal model', 'visual question answering', 'vqa', 'image captioning', 'visual instruction', 'visual grounding', 'visual reasoning', 'clip', 'multimodal reasoning', 'vision language', 'image text', 'document understanding', 'chart understanding', 'ocr', 'spatial reasoning', 'unified multimodal'], title: ['multimodal', 'multi modal', 'cross modal', 'visual language', 'omni', 'modality', 'chart'] },
      { id: 'video', label: 'Video Understanding', any: ['video understanding', 'video question answering', 'video llm', 'video language', 'long video', 'action recognition', 'temporal grounding', 'video retrieval', 'egocentric', 'streaming video', 'video captioning', 'moment retrieval'], title: ['video', 'audio visual'] },
      { id: 'speech', label: 'Speech & Audio', any: ['speech recognition', 'asr', 'text to speech', 'tts', 'spoken language', 'speech translation', 'speech synthesis', 'audio generation', 'audio language model', 'speaker', 'speech llm', 'music generation', 'speech language model', 'voice', 'spoken dialogue', 'sound event', 'music'], title: ['speech', 'audio', 'spoken', 'acoustic', 'sound'] },
    ],
  },
  {
    id: 'vision',
    label: 'Vision & Generation',
    topics: [
      { id: 'diffusion', label: 'Diffusion & Flow Models', any: ['diffusion model', 'flow matching', 'score matching', 'score based', 'rectified flow', 'consistency model', 'diffusion transformer', 'classifier free guidance', 'denoising diffusion', 'normalizing flow', 'diffusion sampling', 'schrodinger bridge', 'few step generation', 'stochastic interpolant'], title: ['diffusion', 'flow based', 'generative model', 'denoising', 'autoregressive generation', 'generative modeling', 'vae', 'gan', 'variational autoencoder'] },
      { id: 'imagegen', label: 'Image & Video Generation', any: ['text to image', 'image generation', 'video generation', 'image editing', 'text to video', 'video diffusion', 'image synthesis', 'visual generation', 'image restoration', 'super resolution', 'inpainting', 'visual tokenizer', 'visual autoregressive', 'subject driven', 'video editing', 'image to video', 'image inverse problem'], title: ['stylization', 'image tokenizer', 'deepfake', 'image', 'character animation', 'virtual try on'] },
      { id: 'threed', label: '3D & Rendering', any: ['gaussian splatting', 'neural radiance field', 'nerf', '3d reconstruction', 'novel view synthesis', '3d generation', 'point cloud', 'view synthesis', '3d scene', 'depth estimation', 'camera pose', 'implicit neural representation', '3d shape', 'text to 3d', 'human motion', 'motion generation', 'optical flow'], title: ['3d', '4d', 'mesh', 'scene', 'depth', 'pose', 'rendering', 'avatar', 'motion'] },
      { id: 'recognition', label: 'Recognition & Segmentation', any: ['object detection', 'semantic segmentation', 'image segmentation', 'aerial', 'scene graph generation', 'scene text', 'image classification', 'segment anything', 'instance segmentation', 'visual recognition', 'fine grained recognition', 'open vocabulary', 'visual tracking', 'vision transformer', 'vit', 'object tracking', 'face recognition', 're identification', 'remote sensing', 'visual foundation model', 'vision foundation model'], title: ['image segmentation', 'video segmentation', 'open vocabulary detection', 'visual', 'tracking', 'vision', 'object centric'] },
      { id: 'representation', label: 'Representation Learning', any: ['self supervised learning', 'contrastive learning', 'representation learning', 'masked autoencoder', 'disentangle*', 'unsupervised representation', 'metric learning', 'semi supervised', 'multi view learning', 'few shot learning', 'meta learning', 'continual learning', 'catastrophic forgetting', 'transfer learning', 'class incremental', 'multi task learning', 'representational similarity', 'equivarian*', 'clustering', 'knowledge transfer', 'zero shot learning'], title: ['self supervised', 'contrastive', 'representation', 'lifelong', 'incremental learning', 'embedding', 'few shot', 'invariant', 'symmetry', 'jepa'] },
    ],
  },
  {
    id: 'rl',
    label: 'RL & Robotics',
    topics: [
      { id: 'reinforcement', label: 'Reinforcement Learning', any: ['offline reinforcement learning', 'offline rl', 'markov decision process', 'mdp', 'model based reinforcement learning', 'q learning', 'actor critic', 'policy gradient', 'deep reinforcement learning', 'inverse reinforcement learning', 'imitation learning', 'goal conditioned', 'ppo', 'off policy', 'bellman', 'reward shaping', 'temporal difference', 'safe reinforcement learning', 'world model', 'value function', 'behavior cloning'], title: ['reinforcement learning', 'rl', 'policy', 'policy optimization', 'exploration', 'reward'] },
      { id: 'robotics', label: 'Robotics & Embodied AI', any: ['robot*', 'embodied', 'vision language action', 'vla', 'dexterous', 'humanoid', 'locomotion', 'robotic manipulation', 'visuomotor', 'vision and language navigation', 'motion planning', 'sim to real', 'teleoperation'], title: ['manipulation', 'navigation', 'grasping'] },
      { id: 'driving', label: 'Autonomous Driving', any: ['autonomous driving', 'self driving', 'trajectory prediction', 'autonomous vehicle', 'lidar', 'traffic', 'end to end driving', 'occupancy prediction', 'motion forecasting'], title: ['driving', 'vehicle', 'trajectory forecasting'] },
      { id: 'bandits', label: 'Bandits & Game Theory', any: ['multi armed bandit', 'contextual bandit', 'bandit', 'regret bound', 'nash equilibrium', 'mechanism design', 'game theory', 'game theoretic', 'zero sum game', 'online learning', 'no regret', 'auction', 'incentive', 'stackelberg', 'best arm identification', 'social choice', 'matching market', 'principal agent', 'sublinear regret'], title: ['game', 'regret', 'equilibrium', 'equilibria', 'strategic', 'voting'] },
    ],
  },
  {
    id: 'efficiency',
    label: 'Efficiency & Systems',
    topics: [
      { id: 'compression', label: 'Quantization & Compression', any: ['quantization', 'model compression', 'knowledge distillation', 'network pruning', 'structured pruning', 'post training quantization', 'low bit', 'token pruning', 'layer pruning', 'token reduction', 'token compression', 'weight pruning', 'lottery ticket', 'token merging', 'binary neural network', 'low rank approximation'], title: ['pruning', 'compression', 'distillation', 'quantized', 'compressing', 'sparsity', 'lightweight', 'sparse training', 'distilling', 'small language model'] },
      { id: 'inference', label: 'Fast Inference & Serving', any: ['speculative decoding', 'kv cache', 'llm serving', 'inference acceleration', 'early exit', 'efficient inference', 'inference latency', 'parallel decoding', 'speculative sampling', 'llm inference', 'llm routing', 'model routing', 'on device', 'edge device', 'throughput', 'time to first token', 'caching'], title: ['serving', 'accelerating', 'latency', 'faster', 'inference efficiency', 'cache', 'router', 'routing'] },
      { id: 'systems', label: 'Training Systems & Hardware', any: ['distributed training', 'gpu memory', 'hardware accelerator', 'fpga', 'memory footprint', 'pipeline parallel*', 'data parallel*', 'gradient compression', 'communication efficient', 'neural architecture search', 'compiler', 'energy consumption', 'decentralized training', 'in memory computing', 'analog', 'neuromorphic', 'large scale training', 'checkpointing'], title: ['hardware', 'gpu', 'distributed', 'decentralized', 'parallelism', 'energy efficient', 'chip', 'circuit design'] },
    ],
  },
  {
    id: 'theory',
    label: 'Theory & Methods',
    topics: [
      { id: 'optimization', label: 'Optimization', any: ['stochastic gradient descent', 'sgd', 'convex optimization', 'non convex', 'nonconvex', 'adam', 'muon', 'convergence rate', 'bilevel optimization', 'zeroth order', 'bayesian optimization', 'combinatorial optimization', 'learning rate schedule', 'minimax optimization', 'second order optimization', 'black box optimization', 'multi objective optimization', 'sharpness aware', 'integer programming', 'frank wolfe', 'momentum', 'preconditioning', 'variance reduction', 'traveling salesman', 'vehicle routing', 'hyperparameter optimization'], title: ['optimization', 'optimizer', 'convergence', 'gradient descent', 'convex', 'learning rate', 'sharpness', 'minimax', 'solver'] },
      { id: 'learningtheory', label: 'Learning Theory', any: ['sample complexity', 'generalization bound', 'pac bayes', 'pac learning', 'neural tangent kernel', 'implicit bias', 'statistical learning', 'overparameterized', 'double descent', 'infinite width', 'mean field', 'benign overfitting', 'approximation theory', 'expressive power', 'expressivity', 'lower bound', 'vc dimension', 'excess risk', 'feature learning', 'random feature', 'grokking', 'loss landscape', 'two layer', 'high dimensional limit', 'information theoretic', 'universal approximation', 'polynomial time', 'learnability', 'training dynamics'], title: ['theory', 'provable', 'provably', 'theoretical', 'generalization', 'bound', 'optimal', 'kernel', 'complexity', 'neural network', 'learning dynamics', 'regression', 'asymptotic*', 'neural collapse'] },
      { id: 'probabilistic', label: 'Probabilistic & Bayesian', any: ['bayesian inference', 'variational inference', 'gaussian process*', 'mcmc', 'monte carlo', 'langevin', 'posterior sampling', 'bayesian neural network', 'optimal transport', 'wasserstein', 'density estimation', 'probabilistic inference', 'simulation based inference', 'latent variable model', 'energy based model', 'importance sampling', 'density ratio', 'markov chain', 'kernel density', 'hypothesis testing', 'false discovery rate', 'nonparametric', 'graphical model', 'mixture model'], title: ['bayesian', 'variational', 'sampling', 'probabilistic', 'posterior', 'bayes', 'stochastic', 'sampler', 'statistical', 'two sample', 'e value'] },
      { id: 'causal', label: 'Causal Inference', any: ['causal inference', 'causal discovery', 'treatment effect', 'causal effect', 'counterfactual', 'structural causal model', 'causal graph', 'confounder', 'confounding', 'instrumental variable', 'off policy evaluation', 'causal representation', 'identifiability', 'interventional'], title: ['causal', 'causality', 'intervention'] },
      { id: 'graphs', label: 'Graph Learning', any: ['graph neural network', 'gnn', 'graph learning', 'node classification', 'message passing', 'graph transformer', 'heterophily', 'oversmoothing', 'over smoothing', 'hypergraph', 'graph foundation model', 'graph representation', 'graph classification', 'graph generation', 'temporal graph', 'community detection', 'spectral graph', 'over squashing'], title: ['graph', 'network topology', 'simplicial', 'topological'] },
      { id: 'timeseries', label: 'Time Series & Tabular', any: ['time series', 'tabular', 'forecasting', 'spatio temporal', 'spatiotemporal', 'decision tree', 'gradient boosting', 'temporal point process', 'survival analysis', 'data imputation', 'missing data'], title: ['forecast', 'imputation', 'temporal data'] },
    ],
  },
  {
    id: 'science',
    label: 'Science & Applications',
    topics: [
      { id: 'biochem', label: 'Biology & Chemistry', any: ['protein', 'molecule', 'molecular', 'drug discovery', 'genomic*', 'single cell', 'dna', 'rna', 'gene expression', 'chemistry', 'chemical', 'ligand', 'antibody', 'retrosynthesis', 'crystal', 'materials discovery', 'binding affinity', 'interatomic potential', 'material design', 'cell type', 'perturbation prediction'], title: ['materials', 'cell', 'biology', 'biological', 'enzyme', 'peptide', 'drug', 'gene'] },
      { id: 'health', label: 'Medicine & Health', any: ['medical', 'clinical', 'healthcare', 'electronic health record', 'ehr', 'radiology', 'patient', 'pathology', 'medical imaging', 'diagnosis', 'biomedical', 'mental health', 'ecg', 'histopathology', 'disease', 'mri', 'chest x ray', 'tumor'], title: ['health', 'medicine', 'cancer', 'hospital', 'surgical', 'therapy', 'psychiatric'] },
      { id: 'physics', label: 'Physics, Climate & PDEs', any: ['partial differential equation', 'pde', 'neural operator', 'physics informed', 'pinn', 'fluid dynamics', 'weather forecasting', 'climate', 'dynamical system', 'scientific machine learning', 'quantum', 'symbolic regression', 'turbulence', 'surrogate model', 'earth observation', 'physical simulation', 'hamiltonian', 'neural ode', 'astronom*'], title: ['physics', 'weather', 'simulation', 'physical', 'differential equation', 'geospatial', 'scientific discovery'] },
      { id: 'neuro', label: 'Neuroscience & Brain', any: ['neuroscience', 'fmri', 'eeg', 'brain', 'neural activity', 'neural population', 'cortex', 'cortical', 'spike train', 'brain computer interface', 'neural decoding', 'neural recording', 'hippocamp*', 'biologically plausible', 'visual cortex', 'synaptic'], title: ['neuron', 'neuronal', 'neural coding', 'plasticity'] },
      { id: 'society', label: 'Law, Finance & Education', any: ['legal', 'financial', 'finance', 'education', 'tutoring', 'stock', 'e commerce', 'patent', 'peer review', 'scientific literature', 'scientific paper', 'labor market', 'policy maker', 'economic', 'ai governance', 'ai regulation', 'essay scoring', 'scholarly', 'scientific research'], title: ['law', 'educational', 'court', 'market', 'economics', 'trading', 'scientist', 'science', 'governance', 'teaching', 'student learning', 'classroom', 'citation', 'journalism', 'human ai'] },
    ],
  },
];

export const OTHER_TOPIC = { id: 'other', field: 'other', label: 'Other' };

export const TOPICS = [
  ...FIELDS.flatMap((field) => field.topics.map(({ id, label }) => ({ id, label, field: field.id }))),
  OTHER_TOPIC,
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

const flatten = (value) =>
  ` ${String(value ?? '')
    .toLowerCase()
    .replace(/\\[a-z]+/g, ' ')
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim()} `;

function phraseSource(phrase) {
  const open = phrase.endsWith('*');
  const text = (open ? phrase.slice(0, -1) : phrase).toLowerCase().replace(/[^a-z0-9+ ]+/g, ' ').trim().replace(/\+/g, '\\+');
  if (open) return `${text}[a-z]*`;
  if (/[^aeiou]y$/.test(text)) return `${text.slice(0, -1)}(?:y|ies)`;
  return /(?:s|x|ch|sh)$/.test(text) ? `${text}(?:es)?` : `${text}s?`;
}

// One alternation per topic, longest phrase first, so a paper is read once per topic rather than once per phrase.
function compile(phrases) {
  if (!phrases.length) return null;
  const sources = [...phrases].sort((a, b) => b.length - a.length).map(phraseSource);
  return new RegExp(` (?:${sources.join('|')})(?= )`, 'g');
}

const RULES = FIELDS.flatMap((field) =>
  field.topics.map((topic) => ({ id: topic.id, field: field.id, any: compile(topic.any), title: compile([...topic.title, ...topic.any]) })),
);

const count = (text, pattern) => (pattern ? (text.match(pattern)?.length ?? 0) : 0);

const TITLE_WEIGHT = 5;
const KEYWORD_WEIGHT = 3;
const ABSTRACT_CAP = 5;
const MIN_SCORE = 3;

// Up to three topics per paper, the strongest first.
export function classifyPaper(paper) {
  const title = flatten(paper.title);
  const keywords = ` ${(paper.keywords ?? []).map(flatten).join(' | ')} `;
  const abstract = flatten(paper.abstract);

  const ranked = RULES.map((rule) => {
    const inTitle = count(title, rule.title);
    const specificInTitle = count(title, rule.any);
    const inKeywords = Math.min(count(keywords, rule.title), 2);
    const inAbstract = Math.min(count(abstract, rule.any), ABSTRACT_CAP);
    // A specific phrase in the title outweighs a generic one, which settles most ties the right way.
    return { id: rule.id, score: Math.min(inTitle, 2) * TITLE_WEIGHT + Math.min(specificInTitle, 1) * 2 + inKeywords * KEYWORD_WEIGHT + inAbstract };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (!ranked.length) return { topics: [OTHER_TOPIC.id] };
  const best = ranked[0].score;
  const topics = ranked.filter((item) => item.score >= Math.max(MIN_SCORE, best * 0.4)).slice(0, 3);
  // Nothing scored well: keep the single best guess instead of leaving the paper unsorted.
  return { topics: (topics.length ? topics : best >= 2 ? ranked.slice(0, 1) : [OTHER_TOPIC]).map((item) => item.id) };
}
