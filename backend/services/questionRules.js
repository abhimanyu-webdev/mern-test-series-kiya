export function hasQuestionPrompt(question) {
  return Boolean(question.questionText?.trim() || question.questionImage?.trim())
}

export function hasCompleteChoiceOptions(options, minimum, maximum = 10) {
  return options.length >= minimum
    && options.length <= maximum
    && options.every((option) => Boolean(option.text?.trim() || option.image?.trim()))
}

export function toStudentOption(option) {
  return typeof option === 'string'
    ? option
    : { text: option.text || '', image: option.image || '' }
}
