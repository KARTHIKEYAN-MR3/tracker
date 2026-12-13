(function (global) {
  'use strict';

  const LEVELS = [
    {
      id: 1,
      code: 'Level 1',
      name: 'Fundamentals',
      fullTitle: 'Level 1: Fundamentals',
      description: 'Core syntax, control flow, and foundational Python data structures.',
      accent: '#3b82f6'
    },
    {
      id: 2,
      code: 'Level 2',
      name: 'Core Python',
      fullTitle: 'Level 2: Core Python',
      description: 'Modular functions, file & JSON I/O, error handling, and environments.',
      accent: '#6366f1'
    },
    {
      id: 3,
      code: 'Level 3',
      name: 'Advanced Python',
      fullTitle: 'Level 3: Advanced Python',
      description: 'Object-oriented architecture, decorators, generators, and type safety.',
      accent: '#8b5cf6'
    },
    {
      id: 4,
      code: 'Level 4',
      name: 'Python for JARVIS',
      fullTitle: 'Level 4: Python for JARVIS',
      description: 'System automation, async pipelines, APIs, audio, databases, and testing.',
      accent: '#a855f7'
    }
  ];

  const TOPICS = [
    // Level 1 – Fundamentals
    { id: 1, level: 1, title: 'Variables & Data Types', defaultPriority: 'High', jarvisUse: 'Store assistant states, flags, and sensor readings cleanly.' },
    { id: 2, level: 1, title: 'Input & Output', defaultPriority: 'Medium', jarvisUse: 'Build interactive CLI prompts before adding voice I/O.' },
    { id: 3, level: 1, title: 'Operators', defaultPriority: 'Medium', jarvisUse: 'Evaluate conditions, timers, and system thresholds.' },
    { id: 4, level: 1, title: 'If, Elif, Else', defaultPriority: 'High', jarvisUse: 'Route user intents to the right assistant skill.' },
    { id: 5, level: 1, title: 'For & While Loops', defaultPriority: 'High', jarvisUse: 'Run continuous wake-word listening and event loops.' },
    { id: 6, level: 1, title: 'Strings & String Methods', defaultPriority: 'High', jarvisUse: 'Clean, normalize, and parse spoken command text.' },
    { id: 7, level: 1, title: 'Lists', defaultPriority: 'High', jarvisUse: 'Manage command queues, conversation turns, and reminders.' },
    { id: 8, level: 1, title: 'Tuples', defaultPriority: 'Low', jarvisUse: 'Represent immutable coordinates, hotkeys, and version pairs.' },
    { id: 9, level: 1, title: 'Sets', defaultPriority: 'Low', jarvisUse: 'Deduplicate wake-word aliases and stop-word vocabularies.' },
    { id: 10, level: 1, title: 'Dictionaries', defaultPriority: 'High', jarvisUse: 'Map intent keywords to handler actions and config schemas.' },

    // Level 2 – Core Python
    { id: 11, level: 2, title: 'Functions', defaultPriority: 'High', jarvisUse: 'Isolate each JARVIS capability into reusable skill functions.' },
    { id: 12, level: 2, title: 'Parameters & Return', defaultPriority: 'High', jarvisUse: 'Pass dynamic command arguments and return structured responses.' },
    { id: 13, level: 2, title: 'Scope & Lifetime', defaultPriority: 'Medium', jarvisUse: 'Avoid accidental state leaks across assistant modules.' },
    { id: 14, level: 2, title: 'Lambda Functions', defaultPriority: 'Low', jarvisUse: 'Write concise callbacks for sorting and event filtering.' },
    { id: 15, level: 2, title: 'List Comprehension', defaultPriority: 'Medium', jarvisUse: 'Transform speech tokens and API payloads concisely.' },
    { id: 16, level: 2, title: 'Modules & Packages', defaultPriority: 'High', jarvisUse: 'Organize audio, NLP, and automation plugins cleanly.' },
    { id: 17, level: 2, title: 'Exception Handling', defaultPriority: 'High', jarvisUse: 'Keep JARVIS resilient when mic, network, or tools fail.' },
    { id: 18, level: 2, title: 'File Handling', defaultPriority: 'Medium', jarvisUse: 'Read and persist local transcripts, notes, and prompts.' },
    { id: 19, level: 2, title: 'Working with JSON', defaultPriority: 'High', jarvisUse: 'Load assistant settings and exchange LLM / API payloads.' },
    { id: 20, level: 2, title: 'Virtual Environments & pip', defaultPriority: 'High', jarvisUse: 'Isolate speech, LLM, and vector dependencies safely.' },

    // Level 3 – Advanced Python
    { id: 21, level: 3, title: 'Object-Oriented Programming', defaultPriority: 'High', jarvisUse: 'Architect modular agents, tools, and memory managers.' },
    { id: 22, level: 3, title: 'Classes & Objects', defaultPriority: 'High', jarvisUse: 'Model the core Assistant, Skill, and Context instances.' },
    { id: 23, level: 3, title: 'Constructors', defaultPriority: 'Medium', jarvisUse: 'Initialize models, audio devices, and configs at startup.' },
    { id: 24, level: 3, title: 'Inheritance', defaultPriority: 'Medium', jarvisUse: 'Create specialized skills inheriting from a BaseSkill class.' },
    { id: 25, level: 3, title: 'Encapsulation', defaultPriority: 'Medium', jarvisUse: 'Protect internal memory stores and API keys safely.' },
    { id: 26, level: 3, title: 'Polymorphism', defaultPriority: 'Medium', jarvisUse: 'Execute diverse skills through one unified .run() interface.' },
    { id: 27, level: 3, title: 'Decorators', defaultPriority: 'High', jarvisUse: 'Register voice commands, timing, and auth guards cleanly.' },
    { id: 28, level: 3, title: 'Iterators & Generators', defaultPriority: 'Medium', jarvisUse: 'Stream audio chunks and LLM token responses lazily.' },
    { id: 29, level: 3, title: 'Context Managers', defaultPriority: 'Medium', jarvisUse: 'Safely open/release microphone streams and DB connections.' },
    { id: 30, level: 3, title: 'Type Hints', defaultPriority: 'High', jarvisUse: 'Define reliable tool schemas and catch bugs early.' },

    // Level 4 – Python for JARVIS
    { id: 31, level: 4, title: 'OS & Pathlib', defaultPriority: 'High', jarvisUse: 'Navigate local folders, launch apps, and manage files cross-platform.' },
    { id: 32, level: 4, title: 'Subprocess', defaultPriority: 'High', jarvisUse: 'Execute terminal commands and local scripts on voice request.' },
    { id: 33, level: 4, title: 'Threading & Asyncio', defaultPriority: 'High', jarvisUse: 'Listen for wake words while running background tasks concurrently.' },
    { id: 34, level: 4, title: 'Logging', defaultPriority: 'Medium', jarvisUse: 'Trace assistant decisions, latencies, and runtime errors.' },
    { id: 35, level: 4, title: 'Regular Expressions', defaultPriority: 'Medium', jarvisUse: 'Extract times, paths, and parameters from natural commands.' },
    { id: 36, level: 4, title: 'API Requests', defaultPriority: 'High', jarvisUse: 'Connect to local LLMs (Ollama), weather, and search endpoints.' },
    { id: 37, level: 4, title: 'HTTP & REST', defaultPriority: 'High', jarvisUse: 'Expose or consume local microservices for JARVIS modules.' },
    { id: 38, level: 4, title: 'Working with Audio Files', defaultPriority: 'High', jarvisUse: 'Record speech, run STT (Whisper), and play TTS responses.' },
    { id: 39, level: 4, title: 'Database Connectivity', defaultPriority: 'High', jarvisUse: 'Persist long-term memory, notes, and conversation history in SQLite.' },
    { id: 40, level: 4, title: 'Testing & Debugging', defaultPriority: 'High', jarvisUse: 'Verify intent routing and skills reliably with pytest.' }
  ];

  const MOTIVATION_POOL = [
    'Every great AI assistant starts with rock-solid Python fundamentals. Check off one topic today.',
    'Consistency beats intensity. Even a 25-minute focus block moves JARVIS closer to reality.',
    'Clean data structures today mean clean intent routing in your assistant tomorrow.',
    'Level 2 unlocks when your Level 1 foundations are 100% solid. Keep the momentum going!',
    'Writing personal notes after each topic cements syntax into muscle memory.',
    'When you master Asyncio, Subprocess, and Audio, your local JARVIS truly comes alive.',
    'Small daily commits build extraordinary systems. Protect your study streak!'
  ];

  global.JarvisData = {
    LEVELS,
    TOPICS,
    MOTIVATION_POOL
  };
})(window);
