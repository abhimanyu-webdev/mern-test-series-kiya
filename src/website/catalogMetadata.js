export const catalogTypes = {
  countries: {
    label: "Countries",
    singular: "Country",
    idField: "countryId",
    description: "Explore practice tests available for each country.",
    intro: "Choose a country to find test series aligned with its learning paths.",
  },
  grades: {
    label: "Grades",
    singular: "Grade",
    idField: "gradeId",
    description: "Find practice sets organized by learning level.",
    intro: "Browse available tests for your grade and keep your preparation focused.",
  },
  curriculums: {
    label: "Curriculums",
    singular: "Curriculum",
    idField: "curriculumId",
    description: "Explore tests grouped by curriculum.",
    intro: "Choose a curriculum to see the subjects and test series available to you.",
  },
  subjects: {
    label: "Subjects",
    singular: "Subject",
    idField: "subjectId",
    description: "Build confidence with focused subject practice.",
    intro: "Pick a subject and explore the published tests ready for practice.",
  },
  topics: {
    label: "Test Topics",
    singular: "Topic",
    idField: "topicId",
    description: "Go deeper with topic-focused test series.",
    intro: "Choose a topic to find targeted practice tests and assessments.",
  },
}

export function categoryPath(type, id) {
  return `/${type}/${encodeURIComponent(id)}`
}
