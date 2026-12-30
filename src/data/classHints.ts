// Whether a learner sees hints in the games: their class's setting, or always
// for an independent learner. If the class cannot be read, hints stay on.
import { db, type RustCoastDb } from './db'

export async function hintsAllowed(profileId: string, database: RustCoastDb = db): Promise<boolean> {
  if (!profileId.startsWith('student:')) return true
  try {
    const classId = (await database.profiles.get(profileId))?.classId
    return classId ? ((await database.classes.get(classId))?.hintsEnabled ?? true) : true
  } catch {
    return true
  }
}
