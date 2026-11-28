import Country from '../../models/Country.js'
import Curriculum from '../../models/Curriculum.js'
import Grade from '../../models/Grade.js'
import Question from '../../models/Question.js'
import Subject from '../../models/Subject.js'
import TestSeries from '../../models/TestSeries.js'
import TestTopic from '../../models/TestTopic.js'
import User from '../../models/User.js'

export async function getOverview(req, res) {
  const [
    countries,
    grades,
    curriculums,
    subjects,
    testTopics,
    testSeries,
    questions,
    students,
    tutors,
    admins,
    recentTestSeries,
    recentQuestions,
  ] = await Promise.all([
    Country.countDocuments(),
    Grade.countDocuments(),
    Curriculum.countDocuments(),
    Subject.countDocuments(),
    TestTopic.countDocuments(),
    TestSeries.countDocuments(),
    Question.countDocuments(),
    User.countDocuments({ $or: [{ role: 'student' }, { role: { $exists: false } }] }),
    User.countDocuments({ role: 'tutor' }),
    User.countDocuments({ role: 'admin' }),
    TestSeries.find({})
      .select('title code status testType createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Question.find({})
      .select('questionText questionType testSeries difficulty createdAt')
      .populate('testSeries', 'title code')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ])

  const counts = {
    countries,
    grades,
    curriculums,
    subjects,
    testTopics,
    testSeries,
    questions,
    students,
    tutors,
    admins,
  }
  return res.status(200).json({
    success: true,
    data: { counts, recentTestSeries, recentQuestions },
    counts,
  })
}
