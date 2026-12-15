// All interface text, in one place so it can be translated later (spec §10).
// Plain words, active verbs, sentence case.
export const strings = {
  appName: 'Rust Coast',
  nav: { explore: 'Explore', student: 'Student', teacher: 'Teacher', data: 'Your data' },
  explore: { title: 'Explore the town', body: 'The town is being built. Check back soon.' },
  student: { title: 'Student', body: 'Load a class pack from your teacher to start.' },
  teacher: { title: 'Teacher', body: 'Teacher tools are coming soon.' },
  data: { title: 'Your data' },
  storage: {
    unavailable:
      "This browser can't save your progress, so it will be lost when you close this page. Open Rust Coast in Chrome or Edge to keep it.",
  },
} as const
