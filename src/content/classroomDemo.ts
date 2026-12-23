// Clearly fictional demo content. It is rendered only in the Teacher sample view
// and is never written to the user's class or results tables. Statuses use the
// same vocabulary as real lab results; no numbers or scores are shown.
export const classroomDemo = {
  className: 'Harbour Year 9',
  experimentId: 'fruit-juice-objective',
  students: [
    { nickname: 'Ama', status: 'mastered', prediction: 'correct' },
    { nickname: 'Kojo', status: 'attempted', prediction: 'incorrect' },
    { nickname: 'Esi', status: 'completed', prediction: 'incorrect' },
  ],
} as const
