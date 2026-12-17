import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useOutletContext, useParams } from "react-router-dom"
import useSiteSettings from "../../services/useSiteSettings"
import { downloadCertificate } from "../certificatePdf"
import {
  advanceStudentQuestion as advanceStudentQuestionRequest,
  getStudentAttempt as getStudentAttemptRequest,
  refreshStudentAttempt as refreshStudentAttemptRequest,
  saveStudentAnswer as saveStudentAnswerRequest,
  submitStudentAttempt as submitStudentAttemptRequest,
} from "../studentApi"
import { playTestSound, playTestSoundSequence } from "../testSounds"
import resolveAssetUrl from "../../services/assetUrl"

const automaticCertificateDownloads = new Map()

function hasQuestionResponse(question, response = question.response) {
  return response.selectedOptionIndexes.length > 0 || response.answerText.trim().length > 0
}

function markSoundPlayed(key) {
  try {
    if (window.localStorage.getItem(key) === "true") return false
    window.localStorage.setItem(key, "true")
  } catch (error) {
    console.warn("Could not save the test sound status.", error)
  }
  return true
}

function wasCertificateDownloaded(attemptId) {
  try {
    return window.localStorage.getItem(`student-certificate-downloaded:${attemptId}`) === "true"
  } catch (error) {
    console.warn("Could not check the automatic certificate download status.", error)
    return false
  }
}

function markCertificateDownloaded(attemptId) {
  try {
    window.localStorage.setItem(`student-certificate-downloaded:${attemptId}`, "true")
  } catch (error) {
    console.warn("Could not save the automatic certificate download status.", error)
  }
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`
}

function formatAnswer(question) {
  if (question.questionType === "single_choice" || question.questionType === "multiple_choice") {
    return question.response.selectedOptionIndexes.map((index) => {
      const option = question.options[index]
      return typeof option === "string" ? option : option?.text || (option?.image ? "Image answer" : "")
    }).filter(Boolean).join(", ")
  }
  return question.response.answerText || "Not answered"
}

function formatCorrectAnswer(question) {
  if (question.questionType === "single_choice" || question.questionType === "multiple_choice") {
    return (question.correctOptionIndexes || []).map((index) => {
      const option = question.options[index]
      return typeof option === "string" ? option : option?.text || (option?.image ? "Image answer" : "")
    }).filter(Boolean).join(", ")
  }
  if (question.questionType === "fill_blanks") return (question.acceptedAnswers || []).join(", ")
  return question.correctAnswer || question.modelAnswer || ""
}

function StudentAttemptPage({ attemptApi }) {
  const getAttemptRequest = attemptApi?.getAttempt || getStudentAttemptRequest
  const refreshAttemptRequest = attemptApi?.refreshAttempt || refreshStudentAttemptRequest
  const saveAnswerRequest = attemptApi?.saveAnswer || saveStudentAnswerRequest
  const advanceQuestionRequest = attemptApi?.advanceQuestion || advanceStudentQuestionRequest
  const submitAttemptRequest = attemptApi?.submitAttempt || submitStudentAttemptRequest
  const { id } = useParams()
  const outletContext = useOutletContext() || {}
  const { user } = outletContext
  const workspaceBasePath = outletContext.basePath || "/admin"
  const { settings, loading: settingsLoading } = useSiteSettings()
  const [attempt, setAttempt] = useState(null)
  const [loadedId, setLoadedId] = useState("")
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [saveStates, setSaveStates] = useState({})
  const [advancing, setAdvancing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [showSubmitConfirmation, setShowSubmitConfirmation] = useState(false)
  const [error, setError] = useState("")
  const [certificateError, setCertificateError] = useState("")
  const [downloadingCertificate, setDownloadingCertificate] = useState(false)
  const [answerFeedback, setAnswerFeedback] = useState(null)
  const answersRef = useRef(new Map())
  const timersRef = useRef(new Map())
  const feedbackTimersRef = useRef(new Map())
  const saveQueuesRef = useRef(new Map())
  const advanceLockRef = useRef(false)
  const advanceQuestionRef = useRef(null)
  const submitLockRef = useRef(false)

  useEffect(() => {
    let active = true
    const timers = timersRef.current
    const feedbackTimers = feedbackTimersRef.current
    getAttemptRequest(id)
      .then(({ data }) => {
        if (!active) return
        const loadedAttempt = data.data.attempt
        setAttempt(loadedAttempt)
        setLoadedId(id)
        answersRef.current = new Map(loadedAttempt.questions.map((question) => [
          question.id,
          question.response,
        ]))
      })
      .catch((requestError) => {
        if (!active) return
        setAttempt(null)
        setLoadedId(id)
        setError(requestError.response?.data?.message || "This test attempt could not be loaded.")
      })
    return () => {
      active = false
      for (const timer of timers.values()) window.clearTimeout(timer)
      for (const timer of feedbackTimers.values()) window.clearTimeout(timer)
    }
  }, [id])

  const persistAnswer = useCallback((questionId, response, playFeedback = false) => {
    const previous = saveQueuesRef.current.get(questionId) || Promise.resolve()
    setSaveStates((current) => ({ ...current, [questionId]: "saving" }))
    const next = previous.catch(() => undefined).then(() => saveAnswerRequest(id, {
      questionId,
      selectedOptionIndexes: response.selectedOptionIndexes,
      answerText: response.answerText,
    }))
    saveQueuesRef.current.set(questionId, next)
    return next.then(({ data }) => {
        const isCorrect = data.data?.isCorrect
        if (playFeedback && typeof isCorrect === "boolean") {
          setAnswerFeedback({ questionId, isCorrect })
          playTestSound(isCorrect ? "correct" : "wrong")
          const activeQuestion = attempt?.questions?.[attempt.activeQuestionIndex]
          if (activeQuestion?.id === questionId && attempt.activeQuestionIndex < attempt.questions.length - 1) {
            const previousTimer = feedbackTimersRef.current.get(questionId)
            if (previousTimer) window.clearTimeout(previousTimer)
            const timer = window.setTimeout(() => {
              feedbackTimersRef.current.delete(questionId)
              advanceQuestionRef.current?.(false)
            }, 1100)
            feedbackTimersRef.current.set(questionId, timer)
          }
        }
        setSaveStates((current) => ({ ...current, [questionId]: "saved" }))
        return data
      })
      .catch((requestError) => {
        setSaveStates((current) => ({ ...current, [questionId]: "error" }))
        setError(requestError.response?.data?.message || "An answer could not be saved. Check your connection and retry.")
        throw requestError
      })
      .finally(() => {
        if (saveQueuesRef.current.get(questionId) === next) saveQueuesRef.current.delete(questionId)
      })
  }, [attempt?.activeQuestionIndex, attempt?.questions, id])

  useEffect(() => {
    setAnswerFeedback(null)
  }, [attempt?.activeQuestionIndex])

  const updateResponse = useCallback((questionId, response, playFeedback = false) => {
    answersRef.current.set(questionId, response)
    setAttempt((current) => ({
      ...current,
      questions: current.questions.map((question) => (
        question.id === questionId ? { ...question, response } : question
      )),
    }))
    setError("")
    const priorTimer = timersRef.current.get(questionId)
    if (priorTimer) window.clearTimeout(priorTimer)
    if (playFeedback) {
      timersRef.current.delete(questionId)
      persistAnswer(questionId, response, true).catch(() => undefined)
      return
    }
    const timer = window.setTimeout(() => {
      timersRef.current.delete(questionId)
      persistAnswer(questionId, response).catch(() => undefined)
    }, 500)
    timersRef.current.set(questionId, timer)
  }, [persistAnswer])

  const submitAttempt = useCallback(async () => {
    if (submitLockRef.current || !attempt || attempt.status !== "in_progress") return
    submitLockRef.current = true
    setSubmitting(true)
    setShowSubmitConfirmation(false)
    setError("")
    try {
      const activeQuestion = attempt.questions[attempt.activeQuestionIndex]
      if (activeQuestion) {
        const timer = timersRef.current.get(activeQuestion.id)
        if (timer) window.clearTimeout(timer)
        timersRef.current.delete(activeQuestion.id)
        const response = answersRef.current.get(activeQuestion.id) || activeQuestion.response
        await persistAnswer(activeQuestion.id, response)
      }
      const { data } = await submitAttemptRequest(id)
      setAttempt(data.data.attempt)
    } catch (requestError) {
      const submittedAttempt = requestError.response?.data?.data?.attempt
      if (submittedAttempt) setAttempt(submittedAttempt)
      setError(requestError.response?.data?.message || "Your test could not be submitted. Please retry.")
      submitLockRef.current = false
    } finally {
      setSubmitting(false)
    }
  }, [attempt, id, persistAnswer])

  const advanceQuestion = useCallback(async (automatic = false) => {
    if (advanceLockRef.current || !attempt || attempt.status !== "in_progress") return
    const activeQuestion = attempt.questions[attempt.activeQuestionIndex]
    if (!activeQuestion) return

    advanceLockRef.current = true
    setAdvancing(true)
    setError("")
    const timer = timersRef.current.get(activeQuestion.id)
    const hasPendingTimer = Boolean(timer)
    if (timer) window.clearTimeout(timer)
    timersRef.current.delete(activeQuestion.id)
    const response = answersRef.current.get(activeQuestion.id) || activeQuestion.response

    try {
      if (automatic) {
        const pendingSave = saveQueuesRef.current.get(activeQuestion.id)
        if (pendingSave) {
          try {
            await pendingSave
          } catch (saveError) {
            if (saveError.response?.status === 409) {
              setError("")
            } else {
              setError("Your latest answer may not have synchronized before the question locked.")
            }
          }
        } else if (hasPendingTimer) {
          try {
            await persistAnswer(activeQuestion.id, response)
          } catch (saveError) {
            if (saveError.response?.status === 409) {
              setError("")
            } else {
              setError("Your latest answer may not have synchronized before the question locked.")
            }
          }
        }
      } else {
        await persistAnswer(activeQuestion.id, response)
      }

      const { data } = await advanceQuestionRequest(id, activeQuestion.id, automatic)
      setAttempt(data.data.attempt)
    } catch (requestError) {
      const serverAttempt = requestError.response?.data?.data?.attempt
      if (serverAttempt) setAttempt(serverAttempt)
      setError(requestError.response?.data?.message || "The next question could not be loaded. Please retry.")
    } finally {
      advanceLockRef.current = false
      setAdvancing(false)
    }
  }, [attempt, id, persistAnswer])

  const finalResultId = attempt?.resultsReleased && attempt.scoreIsFinal
    ? String(attempt.id)
    : ""
  const lockedUnansweredQuestionIds = attempt?.questions
    .filter((question) => question.isLocked && !hasQuestionResponse(question))
    .map((question) => question.id)
    .join(",") || ""
  const lockSoundAttemptId = attempt?.id
  const waitingForFinalResult = Boolean(
    attempt
    && attempt.status !== "in_progress"
    && (!attempt.resultsReleased || !attempt.scoreIsFinal),
  )

  useEffect(() => {
    if (!waitingForFinalResult) return undefined

    let active = true
    const interval = window.setInterval(() => {
      refreshAttemptRequest(id)
        .then(({ data }) => {
          if (!active) return
          setAttempt(data.data.attempt)
          setError("")
        })
        .catch((requestError) => {
          if (active) setError(requestError.response?.data?.message || "The final result could not be refreshed.")
        })
    }, 30000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [id, waitingForFinalResult])

  useEffect(() => {
    if (!lockSoundAttemptId || !lockedUnansweredQuestionIds) return
    const newLocks = lockedUnansweredQuestionIds.split(",").filter((questionId) => (
      markSoundPlayed(`student-test-lock-played:${lockSoundAttemptId}:${questionId}`)
    ))
    if (newLocks.length) playTestSoundSequence(newLocks.map(() => "lock"))
  }, [lockSoundAttemptId, lockedUnansweredQuestionIds])

  useEffect(() => {
    if (!finalResultId || !attempt?.passed) return undefined

    const timeout = window.setTimeout(() => {
      if (markSoundPlayed(`student-test-win-played:${finalResultId}`)) playTestSound("win")
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [attempt?.passed, finalResultId])

  useEffect(() => {
    if (!finalResultId || !user || settingsLoading || wasCertificateDownloaded(finalResultId)) return
    if (automaticCertificateDownloads.has(finalResultId)) return

    const operation = downloadCertificate(attempt, user, settings)
      .then(() => {
        markCertificateDownloaded(finalResultId)
        setCertificateError("")
      })
      .catch((downloadError) => {
        console.error("Automatic certificate download failed.", downloadError)
        setCertificateError(downloadError.message || "Your certificate could not be downloaded automatically.")
      })
      .finally(() => {
        automaticCertificateDownloads.delete(finalResultId)
      })

    automaticCertificateDownloads.set(finalResultId, operation)
  }, [attempt, finalResultId, settings, settingsLoading, user])

  async function handleCertificateDownload() {
    setDownloadingCertificate(true)
    setCertificateError("")
    try {
      await downloadCertificate(attempt, user, settings)
      markCertificateDownloaded(attempt.id)
    } catch (downloadError) {
      setCertificateError(downloadError.message || "Your certificate could not be downloaded.")
    } finally {
      setDownloadingCertificate(false)
    }
  }

  useEffect(() => {
    advanceQuestionRef.current = advanceQuestion
  }, [advanceQuestion])

  const deadlineAt = attempt?.currentQuestionDeadlineAt
  const attemptStatus = attempt?.status
  useEffect(() => {
    if (!deadlineAt || attemptStatus !== "in_progress") return undefined
    function updateClock(playTick) {
      const seconds = Math.max(0, Math.ceil((new Date(deadlineAt).getTime() - Date.now()) / 1000))
      setRemainingSeconds(seconds)
      if (seconds > 0 && playTick) playTestSound("tick")
      if (seconds === 0 && advanceQuestionRef.current) {
        advanceQuestionRef.current(true)
      }
    }
    updateClock(false)
    const interval = window.setInterval(() => updateClock(true), 1000)
    return () => window.clearInterval(interval)
  }, [deadlineAt, attemptStatus])

  if (loadedId !== id) return <main className="student-content"><p className="student-loading-inline">Loading your test...</p></main>
  if (!attempt) {
    return <main className="student-content"><p className="student-notice student-notice--error" role="alert">{error || "Test attempt not found."}</p><Link to="/student/attempts">My attempts</Link></main>
  }

  if (attempt.status !== "in_progress") {
    const resultsPending = !attempt.resultsReleased
    return (
      <main className="student-content">
        {error && <p className="student-notice student-notice--error" role="alert">{error}</p>}
        <Link className="student-back-link" to="/student/attempts">← My attempts</Link>
        <section className="student-result-card">
          <span className="student-eyebrow">{attempt.status === "awaiting_review" ? "SUBMITTED · REVIEW IN PROGRESS" : "TEST SUBMITTED"}</span>
          <h1>{attempt.testSeries.title}</h1>
          {resultsPending ? (
            <p className="student-result-pending">Your submission is saved. Results will be available when they are released.</p>
          ) : (
            <>
              {!attempt.scoreIsFinal && <p className="student-result-pending">Some written answers are awaiting manual review. This score is provisional.</p>}
              <div className="student-score">{attempt.score} <span>/ {attempt.maxScore}</span></div>
              {attempt.scoreIsFinal && (
                <p className={attempt.passed ? "student-result-pass" : "student-result-fail"}>
                  {attempt.passed ? "You passed this test." : "You did not reach the passing score."}
                </p>
              )}
              {attempt.scoreIsFinal && attempt.passed && (
                <div className="student-result-congratulations">
                  <span aria-hidden="true">★</span>
                  <div>
                    <strong>Congratulations!</strong>
                    <p>Wishing you continued success in your learning journey.</p>
                  </div>
                </div>
              )}
            </>
          )}
          {certificateError && <p className="student-notice student-notice--error" role="alert">{certificateError}</p>}
          <div className="student-result-action-row">
          {attempt.resultsReleased && attempt.scoreIsFinal && (
            <div className="student-certificate-result-actions">
              <button
                className="student-button student-button--primary"
                type="button"
                onClick={handleCertificateDownload}
                disabled={downloadingCertificate}
              >
                {downloadingCertificate ? "Preparing certificate..." : "Download certificate PDF"}
              </button>
              {!attemptApi?.isAdmin && <Link to="/student/certificates">View all certificates</Link>}
            </div>
          )}
          {attempt.pendingReviewCount > 0 && <p>{attempt.pendingReviewCount} written answer{attempt.pendingReviewCount === 1 ? "" : "s"} awaiting review.</p>}
          <div className="student-result-actions">
            {!attemptApi?.isAdmin && <Link className="student-button student-button--primary" to="/student/attempts">View all attempts</Link>}
            <Link className="student-button student-button--secondary" to={attemptApi?.isAdmin ? `${workspaceBasePath}/test-library` : "/student"}>Browse tests</Link>
          </div>
          </div>
          <div className="student-submitted-answers">
            <h2>Your submitted answers</h2>
            {attempt.questions.map((question, index) => (
              <article key={question.id} className={question.isCorrect ? "student-submitted-answer--correct" : ""}>
                <span>
                  Question {index + 1}
                  {typeof question.isCorrect === "boolean" && (
                    <strong className={`student-question-result${question.isCorrect ? " student-question-result--correct" : " student-question-result--wrong"}`}>
                      {question.isCorrect ? "Correct" : "Incorrect"}
                    </strong>
                  )}
                </span>
                {question.questionText && <p>{question.questionText}</p>}
                {question.questionImage && <img className="student-question-image" src={resolveAssetUrl(question.questionImage)} alt="Question visual" onError={(event) => { event.currentTarget.hidden = true }} />}
                <small>{formatAnswer(question)}</small>
                {typeof question.isCorrect === "boolean" && formatCorrectAnswer(question) && (
                  <small className="student-correct-answer">Correct answer: {formatCorrectAnswer(question)}</small>
                )}
                {(question.questionType === "single_choice" || question.questionType === "multiple_choice")
                  && question.response.selectedOptionIndexes.map((optionIndex) => {
                    const option = question.options[optionIndex]
                    const image = typeof option === "string" ? "" : option?.image
                    return image
                      ? <img className="student-option-image" key={`${question.id}-result-${optionIndex}`} src={resolveAssetUrl(image)} alt={`Selected option ${optionIndex + 1}`} onError={(event) => { event.currentTarget.hidden = true }} />
                      : null
                  })}
              </article>
            ))}
          </div>
        </section>
      </main>
    )
  }

  const activeIndex = attempt.activeQuestionIndex || 0
  const question = attempt.questions[activeIndex]
  const response = question.response
  const isChoice = question.questionType === "single_choice" || question.questionType === "multiple_choice"
  const answeredCount = attempt.questions.filter((item) => hasQuestionResponse(item)).length
  const currentSaveState = saveStates[question.id]

  return (
    <main className="student-content student-attempt-page">
      {error && <p className="student-notice student-notice--error" role="alert">{error}</p>}
      <header className="student-attempt-header">
        <div>
          <span className="student-eyebrow">TEST IN PROGRESS</span>
          <h1>{attempt.testSeries.title}</h1>
          <p>{answeredCount} of {attempt.questions.length} questions answered</p>
        </div>
        <div className={`student-timer${remainingSeconds <= 60 ? " student-timer--urgent" : ""}`} aria-live="polite">
          <span>Time for this question</span><strong>{formatTime(remainingSeconds)}</strong>
        </div>
      </header>

      <div className="student-attempt-layout">
        <section className="student-question-card">
          <div className="student-question-meta">
            <span>Question {activeIndex + 1} of {attempt.questions.length}</span>
            <span>{question.marks} mark{question.marks === 1 ? "" : "s"}</span>
          </div>
          {question.readingPassage && (
            <aside className="student-reading-passage" aria-label="Reading passage">
              <strong>Reading passage</strong>
              <p>{question.readingPassage}</p>
            </aside>
          )}
          {question.questionText && <h2>{question.questionText}</h2>}
          {question.questionImage && <img className="student-question-image" src={resolveAssetUrl(question.questionImage)} alt="Question visual" onError={(event) => { event.currentTarget.hidden = true }} />}
          {isChoice && (
            <div className="student-answer-options">
              {question.options.map((option, index) => {
                const checked = response.selectedOptionIndexes.includes(index)
                const optionContent = typeof option === "string" ? { text: option, image: "" } : option
                return (
                  <label
                    className={[
                      "student-answer-option",
                      checked ? " student-answer-option--selected" : "",
                      answerFeedback?.questionId === question.id && checked
                        ? answerFeedback.isCorrect
                          ? " student-answer-option--correct"
                          : " student-answer-option--wrong"
                        : "",
                    ].join("")}
                    key={`${question.id}-${index}`}
                  >
                    <input
                      type={question.questionType === "single_choice" ? "radio" : "checkbox"}
                      name={`answer-${question.id}`}
                      checked={checked}
                      onChange={(event) => {
                        const selectedOptionIndexes = question.questionType === "single_choice"
                          ? [index]
                          : event.target.checked
                            ? [...new Set([...response.selectedOptionIndexes, index])]
                            : response.selectedOptionIndexes.filter((item) => item !== index)
                        updateResponse(question.id, { selectedOptionIndexes, answerText: "" }, true)
                      }}
                      disabled={advancing || submitting || question.isLocked || answerFeedback?.questionId === question.id}
                    />
                    <span className="student-option-letter">{String.fromCharCode(65 + index)}</span>
                    {optionContent?.text && <span>{optionContent.text}</span>}
                    {optionContent?.image && <img className="student-option-image" src={resolveAssetUrl(optionContent.image)} alt={`Option ${String.fromCharCode(65 + index)} visual`} onError={(event) => { event.currentTarget.hidden = true }} />}
                  </label>
                )
              })}
            </div>
          )}
          {question.questionType === "true_false" && (
            <div className="student-answer-options">
              {["true", "false"].map((value) => (
                <label
                  className={[
                    "student-answer-option",
                    response.answerText === value ? " student-answer-option--selected" : "",
                    answerFeedback?.questionId === question.id && response.answerText === value
                      ? answerFeedback.isCorrect
                        ? " student-answer-option--correct"
                        : " student-answer-option--wrong"
                      : "",
                  ].join("")}
                  key={value}
                >
                  <input
                    type="radio"
                    name={`answer-${question.id}`}
                    checked={response.answerText === value}
                    onChange={() => {
                      updateResponse(question.id, { selectedOptionIndexes: [], answerText: value }, true)
                    }}
                    disabled={advancing || submitting || question.isLocked || answerFeedback?.questionId === question.id}
                  />
                  <span>{value === "true" ? "True" : "False"}</span>
                </label>
              ))}
            </div>
          )}
          {!isChoice && question.questionType !== "true_false" && (
            <label className="student-written-answer">
              <span>{question.questionType === "fill_blanks" ? "Your answer" : "Your response"}</span>
              <textarea
                rows={question.questionType === "long_answer" ? 9 : 5}
                maxLength={8000}
                value={response.answerText}
                onChange={(event) => updateResponse(question.id, { selectedOptionIndexes: [], answerText: event.target.value })}
                placeholder="Type your answer here"
                disabled={advancing || submitting || question.isLocked}
              />
            </label>
          )}
          <div className="student-question-footer">
            <span className={`student-save-status${currentSaveState === "error" ? " student-save-status--error" : ""}`} role="status">
              {currentSaveState === "saving" ? "Saving answer..." : currentSaveState === "saved" ? "Answer saved" : currentSaveState === "error" ? "Save failed" : "Answers save automatically"}
            </span>
            <div>
              {activeIndex < attempt.questions.length - 1 ? (
                <button className="student-button student-button--primary" type="button" onClick={() => advanceQuestion(false)} disabled={advancing || submitting}>Next question</button>
              ) : (
                <button className="student-button student-button--primary" type="button" onClick={() => setShowSubmitConfirmation(true)} disabled={advancing || submitting}>Submit test</button>
              )}
            </div>
          </div>
        </section>

        <aside className="student-question-nav">
          <h2>Questions</h2>
          <div>
            {attempt.questions.map((item, index) => {
              const isAnswered = hasQuestionResponse(item)
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`${index === activeIndex ? "student-question-nav--active " : ""}${isAnswered ? "student-question-nav--answered" : ""}`}
                  aria-label={`Go to question ${index + 1}${isAnswered ? ", answered" : ", not answered"}`}
                  aria-current={index === activeIndex ? "step" : undefined}
                  disabled={index !== activeIndex || advancing || submitting}
                >
                  {index + 1}
                </button>
              )
            })}
          </div>
          <p>{answeredCount} answered</p>
          <button className="student-button student-button--primary student-submit-side" type="button" onClick={() => setShowSubmitConfirmation(true)} disabled={advancing || submitting}>Submit test</button>
        </aside>
      </div>

      {showSubmitConfirmation && (
        <div className="student-dialog-backdrop" onMouseDown={() => setShowSubmitConfirmation(false)}>
          <section className="student-dialog" role="dialog" aria-modal="true" aria-labelledby="student-submit-title" onMouseDown={(event) => event.stopPropagation()}>
            <h2 id="student-submit-title">Submit your test?</h2>
            <p>You have answered {answeredCount} of {attempt.questions.length} questions. You cannot change answers after submission.</p>
            <div>
              <button className="student-button student-button--secondary" type="button" onClick={() => setShowSubmitConfirmation(false)}>Keep working</button>
              <button className="student-button student-button--primary" type="button" onClick={() => submitAttempt()} disabled={submitting}>
                {submitting ? "Submitting..." : "Confirm submission"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

export default StudentAttemptPage
