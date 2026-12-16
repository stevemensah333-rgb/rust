// All interface text, in one place so it can be translated later (spec §10).
// Plain words, active verbs, sentence case.
export const strings = {
  appName: 'Rust Coast',
  nav: { explore: 'Explore', student: 'Student', teacher: 'Teacher', data: 'Your data' },
  explore: {
    title: 'Explore the town',
    body: 'The town is being built. Check back soon.',
    shipyard: 'Go to the shipyard',
  },
  mission: {
    notFound: "We couldn't find that mission.",
    backToExplore: 'Back to Explore',
    damaged: "Your saved progress couldn't be read, so this mission starts again from the beginning.",
    loading: 'Loading the mission',
    next: 'Next',
    status: { 'not-started': 'Not started', 'in-progress': 'In progress', solved: 'Solved' },
    stars: (n: number) => `${n} of 3 stars`,
  },
  scene: { next: 'Next', skip: 'Skip', done: 'Done' },
  student: { title: 'Student', body: 'Load a class pack from your teacher to start.' },
  teacher: { title: 'Teacher', body: 'Teacher tools are coming soon.' },
  storage: {
    unavailable:
      "This browser can't save your progress, so it will be lost when you close this page. Open Rust Coast in Chrome or Edge to keep it.",
  },
  update: { ready: 'A new version is ready. Reload to update.', reload: 'Reload' },
  backup: {
    title: 'Your data',
    intro: 'Your progress is saved only on this device. Back it up to a file to keep it safe.',
    backUp: 'Back up my data',
    restore: 'Restore from a file',
    confirm: 'This replaces all progress on this device with the backup. Continue?',
    confirmYes: 'Replace my data',
    cancel: 'Cancel',
    restored: 'Your data is restored.',
    notBackup: 'This file isn\'t a Rust Coast backup. Pick the file you saved with "Back up my data".',
    newer: 'This backup comes from a newer version of Rust Coast. Update the app, then try again.',
    damaged: "This backup is damaged, so it can't be restored. Your data on this device hasn't changed.",
    restoreFailed: "Something went wrong, so the backup wasn't restored. Your data on this device hasn't changed.",
    unavailable: "Backup and restore need saved data, and this browser can't save. Open Rust Coast in Chrome or Edge.",
    installTip:
      'On an iPad, Safari can delete your progress if you don\'t open Rust Coast for about a week. To keep it, tap Share, then "Add to Home Screen".',
    version: 'Version',
    persistHint: 'Your browser may clear saved data if the device runs low on space. Back up now and then to keep it safe.',
  },
} as const
