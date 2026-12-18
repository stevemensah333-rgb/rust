// Clearly fictional demo content. It is rendered only in the Teacher sample view
// and is never written to the user's class or results tables.
export const classroomDemo = {
  className: 'Harbour Year 9',
  missionId: 'shipyard',
  students: [
    { nickname: 'Ama', status: 'solved', stars: 3, correct: 1, total: 1, wrongMetal: null },
    { nickname: 'Kojo', status: 'in-progress', stars: 0, correct: 0, total: 1, wrongMetal: 'Cu' },
    { nickname: 'Esi', status: 'solved', stars: 2, correct: 0, total: 1, wrongMetal: 'Cu' },
  ],
} as const
