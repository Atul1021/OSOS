import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  CheckCircle2,
  ClipboardCheck,
  Database,
  FileText,
  FolderPlus,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { usePermissionCheck } from '../../components/auth/PermissionGate'
import { ModuleLogDrawer } from '../../components/overlays/ModuleLogDrawer'
import { EmptyState } from '../../components/ui/EmptyState'
import { Pagination } from '../../components/ui/Pagination'
import { SelectDropdown } from '../../components/ui/SelectDropdown'
import {
  createBankQuestionApi,
  createManageAssignmentApi,
  createManageQuizApi,
  createQuestionBankApi,
  deleteBankQuestionApi,
  deleteManageAssignmentApi,
  deleteManageQuizApi,
  evaluateSubmissionApi,
  fetchAssignmentSubmissionsApi,
  fetchBankQuestionsApi,
  fetchManageAssignmentsApi,
  fetchManageQuizzesApi,
  fetchQuestionBanksApi,
  updateBankQuestionApi,
  type QuestionBankItem,
  type QuestionBankQuestionItem,
} from '../../services/studentClient'
import {
  fetchSyllabusMeta,
  fetchSyllabusTree,
  type SyllabusChapterItem,
  type SyllabusMetaGrade,
  type SyllabusMetaSubject,
} from '../../services/syllabusClient'
import { fetchRegistrationConfig, type RegistrationFieldConfig } from '../../services/authClient'
import { useAppStore } from '../../store/useAppStore'
import { toFieldConfigMap, validateConfiguredSelect, validateConfiguredText } from '../../utils/formConfigRules'

interface QuestionDraft {
  questionType: 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'TEXT'
  prompt: string
  options: [string, string, string, string]
  correctIndex: number
  correctIndices: number[]
  expectedAnswer: string
  marks: number
  explanation: string
}

export function QuizzesAssignmentsPage({ initialTab }: { initialTab?: 'quizzes' | 'assignments' }) {
  const notify = useAppStore((s) => s.notify)
  const { hasPermission } = usePermissionCheck()
  const canCreate = hasPermission('enrolment:create')
  const canEdit = hasPermission('enrolment:edit')
  const canDelete = hasPermission('enrolment:delete')

  const [tab, setTab] = useState<'quizzes' | 'question-bank' | 'assignments'>(initialTab ?? 'quizzes')

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab)
      setPage(1)
    }
  }, [initialTab])
  const [grades, setGrades] = useState<SyllabusMetaGrade[]>([])
  const [subjects, setSubjects] = useState<SyllabusMetaSubject[]>([])
  const [chapters, setChapters] = useState<SyllabusChapterItem[]>([])

  // Filters & sorting
  const [q, setQ] = useState('')
  const [gradeFilter, setGradeFilter] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [bankFilter, setBankFilter] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState('')
  const [sortBy, setSortBy] = useState<'title' | 'dueDate' | 'createdAt'>('createdAt')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const [quizzes, setQuizzes] = useState<any[]>([])
  const [quizzesTotal, setQuizzesTotal] = useState(0)
  const [assignments, setAssignments] = useState<any[]>([])
  const [assignmentsTotal, setAssignmentsTotal] = useState(0)
  const [questionBanks, setQuestionBanks] = useState<QuestionBankItem[]>([])
  const [bankQuestions, setBankQuestions] = useState<QuestionBankQuestionItem[]>([])
  const [bankQuestionsTotal, setBankQuestionsTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [logsOpen, setLogsOpen] = useState(false)

  // Create Quiz Modal
  const [quizModalOpen, setQuizModalOpen] = useState(false)
  const [qzTitle, setQzTitle] = useState('')
  const [qzDesc, setQzDesc] = useState('')
  const [qzGradeId, setQzGradeId] = useState('')
  const [qzSubjectId, setQzSubjectId] = useState('')
  const [qzChapterId, setQzChapterId] = useState('')
  const [qzTopicId, setQzTopicId] = useState('')
  const [qzDuration, setQzDuration] = useState(15)
  const [qzPassing, setQzPassing] = useState(50)
  const [qzDueDate, setQzDueDate] = useState('')
  const [qzSaveToBankId, setQzSaveToBankId] = useState('')
  const [qzSourceTab, setQzSourceTab] = useState<'BANK' | 'CUSTOM'>('BANK')
  const [qzBankMode, setQzBankMode] = useState<'MANUAL' | 'AUTO'>('MANUAL')
  const [qzAutoCount, setQzAutoCount] = useState(5)
  const [qzAutoBankId, setQzAutoBankId] = useState('')
  const [qzAutoDifficulty, setQzAutoDifficulty] = useState('')
  const [qzUniformMarks, setQzUniformMarks] = useState('')
  const [pickedBankQuestions, setPickedBankQuestions] = useState<QuestionBankQuestionItem[]>([])
  const [pickedMarksMap, setPickedMarksMap] = useState<Record<string, number>>({})
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerSelectedIds, setPickerSelectedIds] = useState<string[]>([])
  const [pickerAllSubjects, setPickerAllSubjects] = useState(false)
  const [qzQuestions, setQzQuestions] = useState<QuestionDraft[]>([
    {
      questionType: 'SINGLE_CHOICE',
      prompt: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      correctIndices: [0],
      expectedAnswer: '',
      marks: 1,
      explanation: '',
    },
  ])
  const [savingQuiz, setSavingQuiz] = useState(false)

  // Create Question Bank Modal
  const [bankModalOpen, setBankModalOpen] = useState(false)
  const [qbTitle, setQbTitle] = useState('')
  const [qbDesc, setQbDesc] = useState('')
  const [qbGradeId, setQbGradeId] = useState('')
  const [qbSubjectId, setQbSubjectId] = useState('')
  const [savingBank, setSavingBank] = useState(false)

  // Add / Edit Question Modal
  const [questionModalOpen, setQuestionModalOpen] = useState(false)
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null)
  const [qnBankId, setQnBankId] = useState('')
  const [qnGradeId, setQnGradeId] = useState('')
  const [qnSubjectId, setQnSubjectId] = useState('')
  const [qnChapterId, setQnChapterId] = useState('')
  const [qnTopicId, setQnTopicId] = useState('')
  const [qnType, setQnType] = useState<'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'TEXT'>('SINGLE_CHOICE')
  const [qnDifficulty, setQnDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM')
  const [qnMarks, setQnMarks] = useState(1)
  const [qnStem, setQnStem] = useState('')
  const [qnOptions, setQnOptions] = useState<[string, string, string, string]>(['', '', '', ''])
  const [qnCorrectIndex, setQnCorrectIndex] = useState(0)
  const [qnCorrectIndices, setQnCorrectIndices] = useState<number[]>([0])
  const [qnExpectedAnswer, setQnExpectedAnswer] = useState('')
  const [qnExplanation, setQnExplanation] = useState('')
  const [savingQuestion, setSavingQuestion] = useState(false)

  // Create Assignment Modal
  const [hwModalOpen, setHwModalOpen] = useState(false)
  const [hwTitle, setHwTitle] = useState('')
  const [hwInstructions, setHwInstructions] = useState('')
  const [hwGradeId, setHwGradeId] = useState('')
  const [hwSubjectId, setHwSubjectId] = useState('')
  const [hwChapterId, setHwChapterId] = useState('')
  const [hwMaxMarks, setHwMaxMarks] = useState(10)
  const [hwDueDate, setHwDueDate] = useState('')
  const [savingHw, setSavingHw] = useState(false)

  // Evaluate Submissions Modal
  const [evalTarget, setEvalTarget] = useState<any | null>(null)
  const [submissions, setSubmissions] = useState<any[]>([])
  const [evalMarks, setEvalMarks] = useState<Record<string, number>>({})
  const [evalFeedback, setEvalFeedback] = useState<Record<string, string>>({})
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null)

  const [quizFieldCfg, setQuizFieldCfg] = useState<Record<string, RegistrationFieldConfig>>({})
  const [qbFieldCfg, setQbFieldCfg] = useState<Record<string, RegistrationFieldConfig>>({})
  const [hwFieldCfg, setHwFieldCfg] = useState<Record<string, RegistrationFieldConfig>>({})
  const [qzErrors, setQzErrors] = useState<Record<string, string>>({})
  const [qbErrors, setQbErrors] = useState<Record<string, string>>({})
  const [qnErrors, setQnErrors] = useState<Record<string, string>>({})
  const [hwErrors, setHwErrors] = useState<Record<string, string>>({})

  const loadMeta = useCallback(async () => {
    try {
      const [meta, tree, qzCfgRes, qbCfgRes, hwCfgRes] = await Promise.all([
        fetchSyllabusMeta(),
        fetchSyllabusTree(),
        fetchRegistrationConfig('QUIZ'),
        fetchRegistrationConfig('QUESTION_BANK'),
        fetchRegistrationConfig('ASSIGNMENT'),
      ])
      setGrades(meta.grades)
      setSubjects(meta.subjects)
      setChapters(tree.items)
      setQuizFieldCfg(toFieldConfigMap(qzCfgRes.fields))
      setQbFieldCfg(toFieldConfigMap(qbCfgRes.fields))
      setHwFieldCfg(toFieldConfigMap(hwCfgRes.fields))
    } catch {
      // ignore meta load errors
    }
  }, [])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [qzRes, hwRes, qbRes, qnRes] = await Promise.all([
        fetchManageQuizzesApi({
          q: q.trim() || undefined,
          gradeId: gradeFilter || undefined,
          subjectId: subjectFilter || undefined,
          status: statusFilter || undefined,
          page: tab === 'quizzes' ? page : 1,
          pageSize,
        }),
        fetchManageAssignmentsApi({
          q: q.trim() || undefined,
          gradeId: gradeFilter || undefined,
          subjectId: subjectFilter || undefined,
          status: statusFilter || undefined,
          page: tab === 'assignments' ? page : 1,
          pageSize,
        }),
        fetchQuestionBanksApi({
          gradeId: gradeFilter || undefined,
          subjectId: subjectFilter || undefined,
        }),
        fetchBankQuestionsApi({
          q: q.trim() || undefined,
          questionBankId: bankFilter || undefined,
          gradeId: gradeFilter || undefined,
          subjectId: subjectFilter || undefined,
          difficulty: difficultyFilter || undefined,
          page: tab === 'question-bank' ? page : 1,
          pageSize: tab === 'question-bank' ? pageSize : 50,
        }),
      ])
      setQuizzes(qzRes.items)
      setQuizzesTotal(qzRes.total)
      setAssignments(hwRes.items)
      setAssignmentsTotal(hwRes.total)
      setQuestionBanks(qbRes.items)
      setBankQuestions(qnRes.items)
      setBankQuestionsTotal(qnRes.total)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load data')
    } finally {
      setLoading(false)
    }
  }, [q, gradeFilter, subjectFilter, statusFilter, bankFilter, difficultyFilter, tab, page, pageSize, notify])

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filteredSubjects = useMemo(
    () => (gradeFilter ? subjects.filter((s) => s.gradeIds.includes(gradeFilter)) : subjects),
    [subjects, gradeFilter],
  )

  const rawList = tab === 'quizzes' ? quizzes : assignments
  const sortedList = useMemo(() => {
    return [...rawList].sort((a, b) => {
      let cmp = 0
      if (sortBy === 'title') cmp = String(a.title).localeCompare(String(b.title))
      else if (sortBy === 'dueDate') {
        const da = a.dueDate ? new Date(a.dueDate).getTime() : 0
        const db = b.dueDate ? new Date(b.dueDate).getTime() : 0
        cmp = da - db
      } else {
        cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [rawList, sortBy, sortDir])

  const handleSort = (col: 'title' | 'dueDate' | 'createdAt') => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(col)
      setSortDir('asc')
    }
  }

  const openCreateQuiz = () => {
    const gId = gradeFilter || grades[1]?.id || grades[0]?.id || ''
    const sId = subjectFilter || subjects.find((s) => s.gradeIds.includes(gId))?.id || ''
    setQzTitle('')
    setQzDesc('')
    setQzGradeId(gId)
    setQzSubjectId(sId)
    setQzChapterId('')
    setQzTopicId('')
    setQzDuration(15)
    setQzPassing(50)
    setQzDueDate('')
    setQzSaveToBankId('')
    setQzSourceTab(questionBanks.length > 0 ? 'BANK' : 'CUSTOM')
    setQzBankMode('MANUAL')
    setQzAutoCount(5)
    setQzAutoBankId('')
    setQzAutoDifficulty('')
    setQzUniformMarks('')
    setPickedBankQuestions([])
    setPickedMarksMap({})
    setQzErrors({})
    setQzQuestions([
      {
        questionType: 'SINGLE_CHOICE',
        prompt: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        correctIndices: [0],
        expectedAnswer: '',
        marks: 1,
        explanation: '',
      },
    ])
    setQuizModalOpen(true)
  }

  const openCreateBank = () => {
    setQbTitle('')
    setQbDesc('')
    setQbGradeId(gradeFilter || '')
    setQbSubjectId(subjectFilter || subjects[0]?.id || '')
    setQbErrors({})
    setBankModalOpen(true)
  }

  const openAddQuestion = () => {
    const defaultBank = questionBanks.find((b) => b.id === bankFilter) ?? questionBanks[0]
    const gId = defaultBank?.gradeId || gradeFilter || grades[1]?.id || grades[0]?.id || ''
    const sId = defaultBank?.subjectId || subjectFilter || subjects.find((s) => s.gradeIds.includes(gId))?.id || ''
    setEditingQuestionId(null)
    setQnBankId(defaultBank?.id || '')
    setQnGradeId(gId)
    setQnSubjectId(sId)
    setQnChapterId('')
    setQnTopicId('')
    setQnType('SINGLE_CHOICE')
    setQnDifficulty('MEDIUM')
    setQnMarks(1)
    setQnStem('')
    setQnOptions(['', '', '', ''])
    setQnCorrectIndex(0)
    setQnCorrectIndices([0])
    setQnExpectedAnswer('')
    setQnExplanation('')
    setQnErrors({})
    setQuestionModalOpen(true)
  }

  const openEditQuestion = (item: QuestionBankQuestionItem) => {
    setEditingQuestionId(item.id)
    setQnBankId(item.questionBankId)
    setQnGradeId(item.gradeId ?? '')
    setQnSubjectId(item.subjectId ?? '')
    setQnChapterId(item.chapterId ?? '')
    setQnTopicId(item.topicId ?? '')
    setQnType(
      item.questionType === 'MULTI_CHOICE' || item.questionType === 'TEXT' ? item.questionType : 'SINGLE_CHOICE',
    )
    setQnDifficulty(item.difficulty)
    setQnMarks(item.marks)
    setQnStem(item.stem)
    const opts: [string, string, string, string] = [
      item.options[0] ?? '',
      item.options[1] ?? '',
      item.options[2] ?? '',
      item.options[3] ?? '',
    ]
    setQnOptions(opts)
    setQnCorrectIndex(item.correctIndex)
    setQnCorrectIndices(item.correctIndices?.length ? item.correctIndices : [item.correctIndex])
    setQnExpectedAnswer(item.expectedAnswer ?? '')
    setQnExplanation(item.explanation ?? '')
    setQnErrors({})
    setQuestionModalOpen(true)
  }

  const handleSaveBank = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const titleErr = validateConfiguredText(qbTitle, qbFieldCfg.qbTitle) ?? (!qbTitle.trim() ? 'Bank Title is required.' : null)
    const subErr = validateConfiguredSelect(qbSubjectId, qbFieldCfg.qbSubjectId) ?? (!qbSubjectId ? 'Subject is required.' : null)
    const gradeErr = validateConfiguredSelect(qbGradeId, qbFieldCfg.qbGradeId)
    const descErr = validateConfiguredText(qbDesc, qbFieldCfg.qbDesc)
    if (titleErr) errs.qbTitle = titleErr
    if (subErr) errs.qbSubjectId = subErr
    if (gradeErr) errs.qbGradeId = gradeErr
    if (descErr) errs.qbDesc = descErr
    setQbErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSavingBank(true)
    try {
      const res = await createQuestionBankApi({
        title: qbTitle.trim(),
        description: qbDesc.trim() || undefined,
        gradeId: qbGradeId || null,
        subjectId: qbSubjectId || null,
      })
      notify('Question Bank created')
      setBankModalOpen(false)
      setBankFilter(res.item.id)
      await loadData()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create question bank')
    } finally {
      setSavingBank(false)
    }
  }

  const handleSaveQuestion = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const bankErr = validateConfiguredSelect(qnBankId, qbFieldCfg.qnBankId) ?? (!qnBankId ? 'Please select a Question Bank.' : null)
    const stemErr = validateConfiguredText(qnStem, qbFieldCfg.qnStem) ?? (qnStem.trim().length < 3 ? 'Question Stem must be at least 3 characters.' : null)
    const diffErr = validateConfiguredSelect(qnDifficulty, qbFieldCfg.qnDifficulty)
    const explErr = validateConfiguredText(qnExplanation, qbFieldCfg.qnExplanation)
    if (bankErr) errs.qnBankId = bankErr
    if (stemErr) errs.qnStem = stemErr
    if (diffErr) errs.qnDifficulty = diffErr
    if (explErr) errs.qnExplanation = explErr
    if (qnMarks < 1 || qnMarks > 20) errs.qnMarks = qbFieldCfg.qnMarks?.errorMessage || 'Marks must be between 1 and 20.'

    const cleanOpts = qnType === 'TEXT' ? [] : qnOptions.map((o) => o.trim()).filter(Boolean)
    if (qnType !== 'TEXT' && cleanOpts.length < 2) {
      errs.qnOptions = 'Please enter at least 2 answer options.'
    }
    if (qnType === 'MULTI_CHOICE' && qnCorrectIndices.filter((i) => i < cleanOpts.length).length === 0) {
      errs.qnOptions = 'Select at least 1 correct option checkbox.'
    }
    setQnErrors(errs)
    if (Object.keys(errs).length > 0) return

    const safeCorrect = qnCorrectIndex < cleanOpts.length ? qnCorrectIndex : 0
    const safeMulti = qnCorrectIndices.filter((i) => i < cleanOpts.length)
    setSavingQuestion(true)
    try {
      const payload = {
        questionBankId: qnBankId,
        gradeId: qnGradeId || null,
        subjectId: qnSubjectId || null,
        chapterId: qnChapterId || null,
        topicId: qnTopicId || null,
        questionType: qnType,
        stem: qnStem.trim(),
        difficulty: qnDifficulty,
        marks: qnMarks,
        explanation: qnExplanation.trim() || undefined,
        options: cleanOpts,
        correctIndex: safeCorrect,
        correctIndices: qnType === 'MULTI_CHOICE' ? (safeMulti.length ? safeMulti : [safeCorrect]) : [],
        expectedAnswer: qnType === 'TEXT' ? qnExpectedAnswer.trim() || null : null,
      }
      if (editingQuestionId) {
        await updateBankQuestionApi(editingQuestionId, payload)
        notify('Question updated')
      } else {
        await createBankQuestionApi(payload)
        notify('Question added to bank')
      }
      setQuestionModalOpen(false)
      await loadData()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save question')
    } finally {
      setSavingQuestion(false)
    }
  }

  const openCreateHw = () => {
    const gId = gradeFilter || grades[1]?.id || grades[0]?.id || ''
    const sId = subjectFilter || subjects.find((s) => s.gradeIds.includes(gId))?.id || ''
    setHwTitle('')
    setHwInstructions('')
    setHwGradeId(gId)
    setHwSubjectId(sId)
    setHwChapterId('')
    setHwMaxMarks(10)
    setHwDueDate('')
    setHwErrors({})
    setHwModalOpen(true)
  }

  const handleSaveQuiz = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const gradeErr = validateConfiguredSelect(qzGradeId, quizFieldCfg.qzGradeId) ?? (!qzGradeId ? 'Course / Grade is required.' : null)
    const subErr = validateConfiguredSelect(qzSubjectId, quizFieldCfg.qzSubjectId) ?? (!qzSubjectId ? 'Subject is required.' : null)
    const chapErr = validateConfiguredSelect(qzChapterId, quizFieldCfg.qzChapterId)
    const topicErr = validateConfiguredSelect(qzTopicId, quizFieldCfg.qzTopicId)
    const titleErr = validateConfiguredText(qzTitle, quizFieldCfg.qzTitle) ?? (qzTitle.trim().length < 3 ? 'Quiz Title must be at least 3 characters.' : null)
    const descErr = validateConfiguredText(qzDesc, quizFieldCfg.qzDesc)
    const dueErr = validateConfiguredSelect(qzDueDate, quizFieldCfg.qzDueDate)
    if (gradeErr) errs.qzGradeId = gradeErr
    if (subErr) errs.qzSubjectId = subErr
    if (chapErr) errs.qzChapterId = chapErr
    if (topicErr) errs.qzTopicId = topicErr
    if (titleErr) errs.qzTitle = titleErr
    if (descErr) errs.qzDesc = descErr
    if (dueErr) errs.qzDueDate = dueErr
    if (qzDuration < 1 || qzDuration > 180) errs.qzDuration = quizFieldCfg.qzDuration?.errorMessage || 'Duration must be 1–180 mins.'
    if (qzPassing < 1 || qzPassing > 100) errs.qzPassing = quizFieldCfg.qzPassing?.errorMessage || 'Pass % must be 1–100.'

    const isBankTab = qzSourceTab === 'BANK'
    if (isBankTab) {
      if (qzBankMode === 'AUTO' && (qzAutoCount < 1 || qzAutoCount > 100)) {
        errs.qzAutoCount = 'Enter between 1 and 100 questions.'
      }
      if (qzBankMode === 'MANUAL' && pickedBankQuestions.length === 0) {
        errs.qzSource = 'Pick at least 1 question from the Question Bank, or switch to Auto Select / Create Manually.'
      }
    } else {
      qzQuestions.forEach((item, idx) => {
        if (item.prompt.trim().length < 3) {
          errs[`qPrompt_${idx}`] = 'Question prompt must be at least 3 characters.'
        }
        if (item.questionType !== 'TEXT') {
          const cleanOpts = item.options.map((o) => o.trim()).filter(Boolean)
          if (cleanOpts.length < 2) {
            errs[`qOpts_${idx}`] = 'Enter at least 2 options.'
          } else if (item.questionType === 'MULTI_CHOICE' && item.correctIndices.filter((i) => i < cleanOpts.length).length === 0) {
            errs[`qOpts_${idx}`] = 'Select at least 1 correct option checkbox.'
          }
        }
      })
    }

    setQzErrors(errs)
    if (Object.keys(errs).length > 0) return

    const validQuestions = isBankTab
      ? []
      : qzQuestions.map((item) => {
          const cleanOpts = item.questionType === 'TEXT' ? [] : item.options.map((o) => o.trim()).filter(Boolean)
          return {
            questionType: item.questionType,
            prompt: item.prompt.trim(),
            options: cleanOpts,
            correctIndex: item.correctIndex < cleanOpts.length ? item.correctIndex : 0,
            correctIndices:
              item.questionType === 'MULTI_CHOICE'
                ? item.correctIndices.filter((i) => i < cleanOpts.length)
                : [],
            expectedAnswer: item.questionType === 'TEXT' ? item.expectedAnswer.trim() || null : null,
            marks: item.marks,
            explanation: item.explanation.trim() || undefined,
          }
        })
    const parsedUniformMarks = qzUniformMarks.trim() ? Math.max(1, Number(qzUniformMarks) || 1) : null
    setSavingQuiz(true)
    try {
      await createManageQuizApi({
        title: qzTitle.trim(),
        description: qzDesc.trim() || undefined,
        gradeId: qzGradeId,
        subjectId: qzSubjectId,
        chapterId: qzChapterId || null,
        topicId: qzTopicId || null,
        durationMins: qzDuration,
        passingPercent: qzPassing,
        dueDate: qzDueDate || null,
        status: 'PUBLISHED',
        uniformMarks: parsedUniformMarks,
        autoSelect:
          isBankTab && qzBankMode === 'AUTO'
            ? {
                enabled: true,
                count: Math.max(1, qzAutoCount),
                questionBankId: qzAutoBankId || null,
                subjectId: qzSubjectId,
                chapterId: qzChapterId || null,
                topicId: qzTopicId || null,
                difficulty: qzAutoDifficulty || null,
              }
            : undefined,
        selectedBankQuestions:
          isBankTab && qzBankMode === 'MANUAL'
            ? pickedBankQuestions.map((q) => ({
                questionId: q.id,
                marks: pickedMarksMap[q.id] ?? q.marks,
              }))
            : [],
        saveToBankId: !isBankTab ? qzSaveToBankId || null : null,
        questions: validQuestions,
      })
      notify('Quiz published successfully')
      setQuizModalOpen(false)
      await loadData()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create quiz')
    } finally {
      setSavingQuiz(false)
    }
  }

  const handleSaveHw = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const gradeErr = validateConfiguredSelect(hwGradeId, hwFieldCfg.hwGradeId) ?? (!hwGradeId ? 'Course / Grade is required.' : null)
    const subErr = validateConfiguredSelect(hwSubjectId, hwFieldCfg.hwSubjectId) ?? (!hwSubjectId ? 'Subject is required.' : null)
    const chapErr = validateConfiguredSelect(hwChapterId, hwFieldCfg.hwChapterId)
    const titleErr = validateConfiguredText(hwTitle, hwFieldCfg.hwTitle) ?? (hwTitle.trim().length < 3 ? 'Assignment Title must be at least 3 characters.' : null)
    const instErr = validateConfiguredText(hwInstructions, hwFieldCfg.hwInstructions)
    const dueErr = validateConfiguredSelect(hwDueDate, hwFieldCfg.hwDueDate)
    if (gradeErr) errs.hwGradeId = gradeErr
    if (subErr) errs.hwSubjectId = subErr
    if (chapErr) errs.hwChapterId = chapErr
    if (titleErr) errs.hwTitle = titleErr
    if (instErr) errs.hwInstructions = instErr
    if (dueErr) errs.hwDueDate = dueErr
    if (hwMaxMarks < 1 || hwMaxMarks > 100) errs.hwMaxMarks = hwFieldCfg.hwMaxMarks?.errorMessage || 'Max Marks must be between 1 and 100.'
    setHwErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSavingHw(true)
    try {
      await createManageAssignmentApi({
        title: hwTitle.trim(),
        instructions: hwInstructions.trim() || undefined,
        gradeId: hwGradeId,
        subjectId: hwSubjectId,
        chapterId: hwChapterId || null,
        maxMarks: hwMaxMarks,
        dueDate: hwDueDate || null,
        status: 'PUBLISHED',
      })
      notify('Assignment published successfully')
      setHwModalOpen(false)
      await loadData()
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create assignment')
    } finally {
      setSavingHw(false)
    }
  }

  const openSubmissionsModal = async (hw: any) => {
    setEvalTarget(hw)
    try {
      const res = await fetchAssignmentSubmissionsApi(hw.id)
      setSubmissions(res.items)
      const marksMap: Record<string, number> = {}
      const fbMap: Record<string, string> = {}
      for (const s of res.items) {
        marksMap[s.id] = s.marksAwarded ?? hw.maxMarks
        fbMap[s.id] = s.feedback ?? ''
      }
      setEvalMarks(marksMap)
      setEvalFeedback(fbMap)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load submissions')
    }
  }

  const totalCount =
    tab === 'quizzes' ? quizzesTotal : tab === 'question-bank' ? bankQuestionsTotal : assignmentsTotal
  const showQuizTabs = initialTab !== 'assignments'
  const showAssignmentTab = initialTab !== 'quizzes'

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Top Tabs & Primary Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-1.5">
            {showQuizTabs && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setTab('quizzes')
                    setPage(1)
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    tab === 'quizzes' ? 'bg-[#0B7A75] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  Quizzes ({quizzesTotal})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('question-bank')
                    setPage(1)
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    tab === 'question-bank' ? 'bg-[#0B7A75] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Database className="h-3.5 w-3.5" />
                  Question Bank ({bankQuestionsTotal})
                </button>
              </>
            )}
            {showAssignmentTab && (
              <button
                type="button"
                onClick={() => {
                  setTab('assignments')
                  setPage(1)
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  tab === 'assignments' ? 'bg-[#0B7A75] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Assignments ({assignmentsTotal})
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLogsOpen(true)}
              title="Activity Logs"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <History className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            {canCreate && tab === 'question-bank' && (
              <button
                type="button"
                onClick={openCreateBank}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-3 py-1.5 text-xs font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
              >
                <FolderPlus className="h-3.5 w-3.5" /> New Bank
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={
                  tab === 'quizzes' ? openCreateQuiz : tab === 'question-bank' ? openAddQuestion : openCreateHw
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#096460]"
              >
                <Plus className="h-3.5 w-3.5" />
                {tab === 'quizzes' ? 'Create Quiz' : tab === 'question-bank' ? 'Add Question' : 'Create Assignment'}
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 gap-2.5 border-b border-slate-100 bg-slate-50/50 px-4 py-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              placeholder="Search title or code…"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs outline-none focus:border-[#0B7A75]"
            />
          </div>
          <SelectDropdown
            size="sm"
            value={gradeFilter}
            placeholder="All Grades"
            options={[{ value: '', label: 'All Grades' }, ...grades.map((g) => ({ value: g.id, label: g.name }))]}
            onChange={(v) => {
              setGradeFilter(v)
              setSubjectFilter('')
              setPage(1)
            }}
          />
          <SelectDropdown
            size="sm"
            searchable
            value={subjectFilter}
            placeholder="All Subjects"
            options={[
              { value: '', label: 'All Subjects' },
              ...filteredSubjects.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
            ]}
            onChange={(v) => {
              setSubjectFilter(v)
              setPage(1)
            }}
          />
          {tab === 'question-bank' ? (
            <div className="flex gap-2">
              <div className="flex-1">
                <SelectDropdown
                  size="sm"
                  value={bankFilter}
                  placeholder="All Banks"
                  options={[
                    { value: '', label: 'All Banks' },
                    ...questionBanks.map((b) => ({
                      value: b.id,
                      label: `${b.title}${b.subject ? ` · ${b.subject.name}` : ''} (${b._count?.questions ?? 0})`,
                    })),
                  ]}
                  onChange={(v) => {
                    setBankFilter(v)
                    setPage(1)
                  }}
                />
              </div>
              <div className="w-32">
                <SelectDropdown
                  size="sm"
                  value={difficultyFilter}
                  placeholder="Difficulty"
                  options={[
                    { value: '', label: 'All Levels' },
                    { value: 'EASY', label: 'Easy' },
                    { value: 'MEDIUM', label: 'Medium' },
                    { value: 'HARD', label: 'Hard' },
                  ]}
                  onChange={(v) => {
                    setDifficultyFilter(v)
                    setPage(1)
                  }}
                />
              </div>
            </div>
          ) : (
            <SelectDropdown
              size="sm"
              value={statusFilter}
              placeholder="All Statuses"
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'PUBLISHED', label: 'Published' },
                { value: 'DRAFT', label: 'Draft' },
                { value: 'ARCHIVED', label: 'Archived' },
              ]}
              onChange={(v) => {
                setStatusFilter(v)
                setPage(1)
              }}
            />
          )}
        </div>

        {/* Listing Table */}
        <div className="p-4">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-500">Loading {tab}…</div>
          ) : tab === 'question-bank' ? (
            bankQuestions.length === 0 ? (
              <EmptyState
                title="No Questions in Question Bank"
                description={
                  canCreate
                    ? 'Click + New Bank and + Add Question above to build a reusable question bank for quizzes.'
                    : 'No questions match the selected filters.'
                }
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                        <th className="px-3 py-2.5">Question Stem</th>
                        <th className="px-3 py-2.5">Bank</th>
                        <th className="px-3 py-2.5">Grade &amp; Subject</th>
                        <th className="px-3 py-2.5">Difficulty</th>
                        <th className="px-3 py-2.5">Marks</th>
                        <th className="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bankQuestions.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="max-w-md px-3 py-2.5">
                            <div className="font-semibold text-slate-900">{item.stem}</div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {item.options.length} options · Answer: {item.options[item.correctIndex] ?? '—'}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded bg-[#eef8f6] px-2 py-0.5 text-[11px] font-semibold text-[#0B7A75]">
                              {item.bank?.title ?? '—'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-800">{item.grade?.name ?? 'All Grades'}</div>
                            <div className="text-[11px] text-slate-500">{item.subject?.name ?? 'All Subjects'}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                                item.difficulty === 'EASY'
                                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                  : item.difficulty === 'HARD'
                                    ? 'bg-rose-50 text-rose-700 ring-rose-200'
                                    : 'bg-amber-50 text-amber-700 ring-amber-200'
                              }`}
                            >
                              {item.difficulty}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-700">{item.marks}</td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEditQuestion(item)}
                                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                                  title="Edit Question"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteBankQuestionApi(item.id)
                                    notify('Question removed from bank')
                                    await loadData()
                                  }}
                                  className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                                  title="Delete Question"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  <Pagination
                    page={page}
                    pageSize={pageSize}
                    total={bankQuestionsTotal}
                    onPageChange={setPage}
                    onPageSizeChange={(n) => {
                      setPageSize(n)
                      setPage(1)
                    }}
                  />
                </div>
              </>
            )
          ) : sortedList.length === 0 ? (
            <EmptyState
              title={`No ${tab === 'quizzes' ? 'Quizzes' : 'Assignments'} Found`}
              description={
                canCreate
                  ? `Click + Create ${tab === 'quizzes' ? 'Quiz' : 'Assignment'} above to publish one for students.`
                  : 'No items match the selected filters.'
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      <th className="px-3 py-2.5">Code</th>
                      <th className="px-3 py-2.5">
                        <button type="button" onClick={() => handleSort('title')} className="hover:text-slate-900">
                          Title {sortBy === 'title' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">Grade &amp; Subject</th>
                      <th className="px-3 py-2.5">{tab === 'quizzes' ? 'Questions / Time' : 'Max Marks'}</th>
                      <th className="px-3 py-2.5">
                        <button type="button" onClick={() => handleSort('dueDate')} className="hover:text-slate-900">
                          Due Date {sortBy === 'dueDate' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                        </button>
                      </th>
                      <th className="px-3 py-2.5">{tab === 'quizzes' ? 'Attempts' : 'Submissions'}</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedList.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <span className="rounded bg-[#eef8f6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0B7A75]">
                            {item.code}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900">{item.title}</div>
                          {item.chapter?.title && <div className="text-[11px] text-slate-500">{item.chapter.title}</div>}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-800">{item.grade?.name}</div>
                          <div className="text-[11px] text-slate-500">{item.subject?.name}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {tab === 'quizzes'
                            ? `${item.questions?.length ?? 0} Qs · ${item.durationMins} min`
                            : `${item.maxMarks} Marks`}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                          {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : 'No deadline'}
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-slate-700">
                          {tab === 'quizzes' ? item._count?.attempts ?? 0 : item._count?.submissions ?? 0}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            {item.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {tab === 'assignments' && (
                              <button
                                type="button"
                                onClick={() => void openSubmissionsModal(item)}
                                className="rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-2.5 py-1 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                              >
                                Submissions
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (tab === 'quizzes') await deleteManageQuizApi(item.id)
                                  else await deleteManageAssignmentApi(item.id)
                                  notify(`${tab === 'quizzes' ? 'Quiz' : 'Assignment'} deleted`)
                                  await loadData()
                                }}
                                className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={totalCount}
                  onPageChange={setPage}
                  onPageSizeChange={(n) => {
                    setPageSize(n)
                    setPage(1)
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Create Quiz Modal */}
      {quizModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <form
              noValidate
              onSubmit={handleSaveQuiz}
              className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900">Create New Quiz</h3>
                <button type="button" onClick={() => setQuizModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-4 overflow-y-auto p-5 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Course / Grade *</label>
                    <SelectDropdown
                      size="sm"
                      value={qzGradeId}
                      options={grades.map((g) => ({ value: g.id, label: g.name }))}
                      onChange={(v) => {
                        setQzGradeId(v)
                        setQzSubjectId('')
                        setQzChapterId('')
                        setQzTopicId('')
                        setQzErrors((prev) => ({ ...prev, qzGradeId: '' }))
                      }}
                    />
                    {qzErrors.qzGradeId && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzGradeId}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Subject *</label>
                    <SelectDropdown
                      size="sm"
                      searchable
                      value={qzSubjectId}
                      options={subjects
                        .filter((s) => !qzGradeId || s.gradeIds.includes(qzGradeId))
                        .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
                      onChange={(v) => {
                        setQzSubjectId(v)
                        setQzChapterId('')
                        setQzTopicId('')
                        setQzErrors((prev) => ({ ...prev, qzSubjectId: '' }))
                      }}
                    />
                    {qzErrors.qzSubjectId && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzSubjectId}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Chapter (Optional)</label>
                    <SelectDropdown
                      size="sm"
                      value={qzChapterId}
                      placeholder="Whole Subject"
                      options={[
                        { value: '', label: 'Whole Subject' },
                        ...chapters
                          .filter((c) => (!qzGradeId || c.gradeId === qzGradeId) && (!qzSubjectId || c.subjectId === qzSubjectId))
                          .map((c) => ({ value: c.id, label: c.title })),
                      ]}
                      onChange={(v) => {
                        setQzChapterId(v)
                        setQzTopicId('')
                        setQzErrors((prev) => ({ ...prev, qzChapterId: '' }))
                      }}
                    />
                    {qzErrors.qzChapterId && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzChapterId}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Topic (Optional)</label>
                    <SelectDropdown
                      size="sm"
                      value={qzTopicId}
                      placeholder="Any Topic"
                      options={[
                        { value: '', label: 'Any Topic' },
                        ...(chapters.find((c) => c.id === qzChapterId)?.topics ?? []).map((t) => ({
                          value: t.id,
                          label: t.title,
                        })),
                      ]}
                      onChange={(v) => {
                        setQzTopicId(v)
                        setQzErrors((prev) => ({ ...prev, qzTopicId: '' }))
                      }}
                    />
                    {qzErrors.qzTopicId && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzTopicId}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-700">Quiz Title *</label>
                    <input
                      value={qzTitle}
                      onChange={(e) => {
                        setQzTitle(e.target.value)
                        setQzErrors((prev) => ({ ...prev, qzTitle: '' }))
                      }}
                      placeholder="e.g., Chapter 1 Quick Check"
                      className={`h-9 w-full rounded-lg border px-3 outline-none focus:border-[#0B7A75] ${
                        qzErrors.qzTitle ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'
                      }`}
                    />
                    {qzErrors.qzTitle && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzTitle}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Duration (mins)</label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={qzDuration}
                      onChange={(e) => {
                        setQzDuration(Number(e.target.value) || 0)
                        setQzErrors((prev) => ({ ...prev, qzDuration: '' }))
                      }}
                      className={`h-9 w-full rounded-lg border px-3 ${qzErrors.qzDuration ? 'border-rose-400' : 'border-slate-200'}`}
                    />
                    {qzErrors.qzDuration && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzDuration}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Pass %</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={qzPassing}
                      onChange={(e) => {
                        setQzPassing(Number(e.target.value) || 0)
                        setQzErrors((prev) => ({ ...prev, qzPassing: '' }))
                      }}
                      className={`h-9 w-full rounded-lg border px-3 ${qzErrors.qzPassing ? 'border-rose-400' : 'border-slate-200'}`}
                    />
                    {qzErrors.qzPassing && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzPassing}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-slate-700">Description</label>
                    <input
                      value={qzDesc}
                      onChange={(e) => {
                        setQzDesc(e.target.value)
                        setQzErrors((prev) => ({ ...prev, qzDesc: '' }))
                      }}
                      placeholder="Short instructions for students"
                      className={`h-9 w-full rounded-lg border px-3 ${qzErrors.qzDesc ? 'border-rose-400' : 'border-slate-200'}`}
                    />
                    {qzErrors.qzDesc && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzDesc}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Due Date</label>
                    <input
                      type="date"
                      value={qzDueDate}
                      onChange={(e) => {
                        setQzDueDate(e.target.value)
                        setQzErrors((prev) => ({ ...prev, qzDueDate: '' }))
                      }}
                      className={`h-9 w-full rounded-lg border px-3 ${qzErrors.qzDueDate ? 'border-rose-400' : 'border-slate-200'}`}
                    />
                    {qzErrors.qzDueDate && <p className="mt-1 text-[11px] font-medium text-rose-600">{qzErrors.qzDueDate}</p>}
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setQzSourceTab('BANK')}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                          qzSourceTab === 'BANK' ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Database className="h-3.5 w-3.5" /> From Question Bank
                      </button>
                      <button
                        type="button"
                        onClick={() => setQzSourceTab('CUSTOM')}
                        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                          qzSourceTab === 'CUSTOM' ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" /> Create Manually (Custom)
                      </button>
                    </div>

                    {qzSourceTab === 'BANK' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => setQzBankMode('MANUAL')}
                            className={`rounded-md px-2.5 py-1 transition ${
                              qzBankMode === 'MANUAL' ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Pick Manually
                          </button>
                          <button
                            type="button"
                            onClick={() => setQzBankMode('AUTO')}
                            className={`rounded-md px-2.5 py-1 transition ${
                              qzBankMode === 'AUTO' ? 'bg-[#0B7A75] text-white' : 'text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            Auto Select
                          </button>
                        </div>
                        {qzBankMode === 'MANUAL' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPickerSelectedIds(pickedBankQuestions.map((x) => x.id))
                              setPickerAllSubjects(false)
                              setPickerOpen(true)
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#b9ddd6] bg-[#eef8f6] px-2.5 py-1 text-[11px] font-semibold text-[#0B7A75] hover:bg-[#dff2ee]"
                          >
                            <Database className="h-3 w-3" /> Pick from Question Bank
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setQzQuestions((prev) => [
                            ...prev,
                            {
                              questionType: 'SINGLE_CHOICE',
                              prompt: '',
                              options: ['', '', '', ''],
                              correctIndex: 0,
                              correctIndices: [0],
                              expectedAnswer: '',
                              marks: 1,
                              explanation: '',
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[#b9ddd6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B7A75]"
                      >
                        <Plus className="h-3 w-3" /> Add Question
                      </button>
                    )}
                  </div>

                  {qzSourceTab === 'BANK' && qzBankMode === 'AUTO' && (
                    <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-[#b9ddd6] bg-white p-3 sm:grid-cols-4">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">No. of Questions *</label>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={qzAutoCount}
                          onChange={(e) => setQzAutoCount(Math.max(1, Number(e.target.value) || 1))}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2.5"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">Question Bank</label>
                        <SelectDropdown
                          size="sm"
                          value={qzAutoBankId}
                          placeholder="Any Bank (Subject)"
                          options={[
                            { value: '', label: 'Any Bank (Subject)' },
                            ...questionBanks
                              .filter((b) => !qzSubjectId || b.subjectId === qzSubjectId)
                              .map((b) => ({ value: b.id, label: b.title })),
                          ]}
                          onChange={setQzAutoBankId}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">Difficulty</label>
                        <SelectDropdown
                          size="sm"
                          value={qzAutoDifficulty}
                          placeholder="Any Difficulty"
                          options={[
                            { value: '', label: 'Any Difficulty' },
                            { value: 'EASY', label: 'Easy' },
                            { value: 'MEDIUM', label: 'Medium' },
                            { value: 'HARD', label: 'Hard' },
                          ]}
                          onChange={setQzAutoDifficulty}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-700">Marks / Question</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          placeholder="From Bank"
                          value={qzUniformMarks}
                          onChange={(e) => setQzUniformMarks(e.target.value)}
                          className="h-8 w-full rounded-lg border border-slate-200 px-2.5"
                        />
                      </div>
                    </div>
                  )}

                  {qzSourceTab === 'BANK' && qzBankMode === 'MANUAL' && (
                    pickedBankQuestions.length === 0 ? (
                      <div className={`rounded-lg border border-dashed bg-white px-4 py-6 text-center text-xs ${qzErrors.qzSource ? 'border-rose-400 text-rose-600' : 'border-slate-300 text-slate-500'}`}>
                        {qzErrors.qzSource ? (
                          <span className="font-medium">{qzErrors.qzSource}</span>
                        ) : (
                          <>
                            No questions selected yet. Click <span className="font-semibold text-[#0B7A75]">Pick from Question Bank</span> above to choose questions.
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5 rounded-lg border border-[#b9ddd6] bg-white p-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#0B7A75]">
                            Selected from Question Bank ({pickedBankQuestions.length})
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-semibold text-slate-500">Uniform Marks Override:</span>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              placeholder="Per Q"
                              value={qzUniformMarks}
                              onChange={(e) => setQzUniformMarks(e.target.value)}
                              className="h-7 w-16 rounded border border-slate-200 px-2 text-[11px]"
                            />
                          </div>
                        </div>
                        {pickedBankQuestions.map((bq) => (
                          <div key={bq.id} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2.5 py-1.5">
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-semibold text-slate-800">{bq.stem}</div>
                              <div className="text-[10px] text-slate-500">
                                {bq.bank?.title ?? 'Bank'} · {bq.questionType} · {bq.difficulty}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                                Marks:
                                <input
                                  type="number"
                                  min={1}
                                  max={20}
                                  value={pickedMarksMap[bq.id] ?? bq.marks}
                                  onChange={(e) =>
                                    setPickedMarksMap((prev) => ({
                                      ...prev,
                                      [bq.id]: Math.max(1, Number(e.target.value) || 1),
                                    }))
                                  }
                                  className="h-6 w-12 rounded border border-slate-200 bg-white px-1.5 text-[11px]"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => setPickedBankQuestions((prev) => prev.filter((x) => x.id !== bq.id))}
                                className="text-[11px] text-rose-500 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  )}

                  {qzSourceTab === 'CUSTOM' && questionBanks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                      <span className="text-[11px] font-semibold text-slate-600">Save these questions to Question Bank (optional):</span>
                      <div className="w-56">
                        <SelectDropdown
                          size="sm"
                          value={qzSaveToBankId}
                          placeholder="Don't save to bank"
                          options={[
                            { value: '', label: "Don't save to bank" },
                            ...questionBanks.map((b) => ({ value: b.id, label: b.title })),
                          ]}
                          onChange={setQzSaveToBankId}
                        />
                      </div>
                    </div>
                  )}

                  {qzSourceTab === 'CUSTOM' && qzQuestions.map((qItem, idx) => (
                    <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#0B7A75]">Question {idx + 1}</span>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={qItem.questionType}
                            onChange={(e) =>
                              setQzQuestions((prev) =>
                                prev.map((it, i) =>
                                  i === idx
                                    ? { ...it, questionType: e.target.value as 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'TEXT' }
                                    : it,
                                ),
                              )
                            }
                            className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700"
                          >
                            <option value="SINGLE_CHOICE">Radio Button (Single)</option>
                            <option value="MULTI_CHOICE">Multi Selection (Checkboxes)</option>
                            <option value="TEXT">Text Box (Short Answer)</option>
                          </select>
                          <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                            Marks:
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={qItem.marks}
                              onChange={(e) =>
                                setQzQuestions((prev) =>
                                  prev.map((it, i) =>
                                    i === idx ? { ...it, marks: Math.max(1, Number(e.target.value) || 1) } : it,
                                  ),
                                )
                              }
                              className="h-7 w-14 rounded-lg border border-slate-200 px-2 text-[11px]"
                            />
                          </label>
                          {qzQuestions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setQzQuestions((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-rose-500 hover:underline"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        value={qItem.prompt}
                        onChange={(e) => {
                          setQzQuestions((prev) => prev.map((it, i) => (i === idx ? { ...it, prompt: e.target.value } : it)))
                          setQzErrors((prev) => ({ ...prev, [`qPrompt_${idx}`]: '' }))
                        }}
                        placeholder="Enter question prompt…"
                        className={`h-9 w-full rounded-lg border px-3 ${qzErrors[`qPrompt_${idx}`] ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                      />
                      {qzErrors[`qPrompt_${idx}`] && (
                        <p className="text-[11px] font-medium text-rose-600">{qzErrors[`qPrompt_${idx}`]}</p>
                      )}
                      {qItem.questionType === 'TEXT' ? (
                        <input
                          value={qItem.expectedAnswer}
                          onChange={(e) =>
                            setQzQuestions((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, expectedAnswer: e.target.value } : it)),
                            )
                          }
                          placeholder="Expected short answer (case-insensitive match)…"
                          className="h-8 w-full rounded-lg border border-slate-200 px-3"
                        />
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {qItem.options.map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              {qItem.questionType === 'MULTI_CHOICE' ? (
                                <input
                                  type="checkbox"
                                  checked={qItem.correctIndices.includes(optIdx)}
                                  onChange={(e) =>
                                    setQzQuestions((prev) =>
                                      prev.map((it, i) => {
                                        if (i !== idx) return it
                                        const next = e.target.checked
                                          ? [...it.correctIndices, optIdx]
                                          : it.correctIndices.filter((x) => x !== optIdx)
                                        return { ...it, correctIndices: next }
                                      }),
                                    )
                                  }
                                  title="Mark as correct option"
                                />
                              ) : (
                                <input
                                  type="radio"
                                  name={`correct-${idx}`}
                                  checked={qItem.correctIndex === optIdx}
                                  onChange={() =>
                                    setQzQuestions((prev) =>
                                      prev.map((it, i) => (i === idx ? { ...it, correctIndex: optIdx } : it)),
                                    )
                                  }
                                  title="Mark as correct answer"
                                />
                              )}
                              <input
                                value={opt}
                                onChange={(e) => {
                                  setQzQuestions((prev) =>
                                    prev.map((it, i) => {
                                      if (i !== idx) return it
                                      const nextOpts = [...it.options] as [string, string, string, string]
                                      nextOpts[optIdx] = e.target.value
                                      return { ...it, options: nextOpts }
                                    }),
                                  )
                                  setQzErrors((prev) => ({ ...prev, [`qOpts_${idx}`]: '' }))
                                }}
                                placeholder={`Option ${optIdx + 1}`}
                                className="h-8 flex-1 rounded-lg border border-slate-200 px-2.5"
                              />
                            </div>
                          ))}
                          {qzErrors[`qOpts_${idx}`] && (
                            <p className="sm:col-span-2 text-[11px] font-medium text-rose-600">{qzErrors[`qOpts_${idx}`]}</p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button type="button" onClick={() => setQuizModalOpen(false)} className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingQuiz}
                  className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                >
                  {savingQuiz ? 'Publishing…' : 'Publish Quiz'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Question Bank Picker Modal (inside Create Quiz) */}
      {pickerOpen &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Pick Questions from Question Bank</h3>
                  <p className="text-[11px] text-slate-500">
                    {pickerAllSubjects || !qzSubjectId
                      ? 'Showing questions from all subjects'
                      : `Filtered to ${subjects.find((s) => s.id === qzSubjectId)?.name ?? 'selected subject'}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {qzSubjectId && (
                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <input
                        type="checkbox"
                        checked={pickerAllSubjects}
                        onChange={(e) => setPickerAllSubjects(e.target.checked)}
                      />
                      Show all subjects
                    </label>
                  )}
                  <button type="button" onClick={() => setPickerOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto p-4 text-xs">
                {(() => {
                  const visibleBankQuestions =
                    pickerAllSubjects || !qzSubjectId
                      ? bankQuestions
                      : bankQuestions.filter((bq) => bq.subjectId === qzSubjectId)
                  if (visibleBankQuestions.length === 0) {
                    return (
                      <p className="py-8 text-center text-slate-500">
                        No questions found for this subject in the Question Bank yet.
                      </p>
                    )
                  }
                  return visibleBankQuestions.map((bq) => {
                    const checked = pickerSelectedIds.includes(bq.id)
                    return (
                      <label
                        key={bq.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition ${
                          checked ? 'border-[#0B7A75] bg-[#eef8f6]/60' : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setPickerSelectedIds((prev) =>
                              e.target.checked ? [...prev, bq.id] : prev.filter((id) => id !== bq.id),
                            )
                          }
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-slate-900">{bq.stem}</div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {bq.bank?.title ?? 'Bank'} · {bq.subject?.name ?? 'General'} · {bq.difficulty} · {bq.marks} mark(s) · {bq.options.length} options
                          </div>
                        </div>
                      </label>
                    )
                  })
                })()}
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs">
                <span className="font-semibold text-slate-600">{pickerSelectedIds.length} selected</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setPickerOpen(false)} className="rounded-lg border border-slate-200 px-3.5 py-1.5 font-semibold text-slate-600">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const map = new Map(bankQuestions.map((x) => [x.id, x]))
                      setPickedBankQuestions(pickerSelectedIds.map((id) => map.get(id)).filter(Boolean) as QuestionBankQuestionItem[])
                      setPickerOpen(false)
                    }}
                    className="rounded-lg bg-[#0B7A75] px-4 py-1.5 font-semibold text-white hover:bg-[#096460]"
                  >
                    Use Selected Questions
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Create Question Bank Modal */}
      {bankModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <form noValidate onSubmit={handleSaveBank} className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900">Create Question Bank</h3>
                <button type="button" onClick={() => setBankModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 p-5 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Bank Title *</label>
                  <input
                    value={qbTitle}
                    onChange={(e) => {
                      setQbTitle(e.target.value)
                      setQbErrors((prev) => ({ ...prev, qbTitle: '' }))
                    }}
                    placeholder="e.g., Class 10 Science Chapter 1 Bank"
                    className={`h-9 w-full rounded-lg border px-3 outline-none focus:border-[#0B7A75] ${qbErrors.qbTitle ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                  />
                  {qbErrors.qbTitle && <p className="mt-1 text-[11px] font-medium text-rose-600">{qbErrors.qbTitle}</p>}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Grade (Optional)</label>
                    <SelectDropdown
                      size="sm"
                      value={qbGradeId}
                      placeholder="All Grades"
                      options={[{ value: '', label: 'All Grades' }, ...grades.map((g) => ({ value: g.id, label: g.name }))]}
                      onChange={(v) => {
                        setQbGradeId(v)
                        setQbSubjectId('')
                        setQbErrors((prev) => ({ ...prev, qbGradeId: '' }))
                      }}
                    />
                    {qbErrors.qbGradeId && <p className="mt-1 text-[11px] font-medium text-rose-600">{qbErrors.qbGradeId}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Subject *</label>
                    <SelectDropdown
                      size="sm"
                      searchable
                      value={qbSubjectId}
                      placeholder="Select Subject"
                      options={subjects
                        .filter((s) => !qbGradeId || s.gradeIds.includes(qbGradeId))
                        .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
                      onChange={(v) => {
                        setQbSubjectId(v)
                        setQbErrors((prev) => ({ ...prev, qbSubjectId: '' }))
                      }}
                    />
                    {qbErrors.qbSubjectId && <p className="mt-1 text-[11px] font-medium text-rose-600">{qbErrors.qbSubjectId}</p>}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Description</label>
                  <textarea
                    rows={2}
                    value={qbDesc}
                    onChange={(e) => {
                      setQbDesc(e.target.value)
                      setQbErrors((prev) => ({ ...prev, qbDesc: '' }))
                    }}
                    placeholder="Optional notes about this question bank"
                    className={`w-full rounded-lg border p-2.5 outline-none focus:border-[#0B7A75] ${qbErrors.qbDesc ? 'border-rose-400' : 'border-slate-200'}`}
                  />
                  {qbErrors.qbDesc && <p className="mt-1 text-[11px] font-medium text-rose-600">{qbErrors.qbDesc}</p>}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button type="button" onClick={() => setBankModalOpen(false)} className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingBank}
                  className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                >
                  {savingBank ? 'Creating…' : 'Create Bank'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Add / Edit Question Modal */}
      {questionModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <form noValidate onSubmit={handleSaveQuestion} className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900">
                  {editingQuestionId ? 'Edit Question Bank Item' : 'Add Question to Bank'}
                </h3>
                <button type="button" onClick={() => setQuestionModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 overflow-y-auto p-5 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Question Bank *</label>
                    <SelectDropdown
                      size="sm"
                      value={qnBankId}
                      placeholder="Select Bank"
                      options={questionBanks.map((b) => ({
                        value: b.id,
                        label: `${b.title}${b.subject ? ` · ${b.subject.name}` : ''}`,
                      }))}
                      onChange={(bankId) => {
                        setQnBankId(bankId)
                        const selected = questionBanks.find((b) => b.id === bankId)
                        if (selected?.subjectId) setQnSubjectId(selected.subjectId)
                        if (selected?.gradeId) setQnGradeId(selected.gradeId)
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Difficulty</label>
                    <SelectDropdown
                      size="sm"
                      value={qnDifficulty}
                      options={[
                        { value: 'EASY', label: 'Easy' },
                        { value: 'MEDIUM', label: 'Medium' },
                        { value: 'HARD', label: 'Hard' },
                      ]}
                      onChange={(v) => setQnDifficulty(v as 'EASY' | 'MEDIUM' | 'HARD')}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Marks</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={qnMarks}
                      onChange={(e) => setQnMarks(Number(e.target.value) || 1)}
                      className="h-9 w-full rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Grade (Optional)</label>
                    <SelectDropdown
                      size="sm"
                      value={qnGradeId}
                      placeholder="All Grades"
                      options={[{ value: '', label: 'All Grades' }, ...grades.map((g) => ({ value: g.id, label: g.name }))]}
                      onChange={(v) => {
                        setQnGradeId(v)
                        setQnSubjectId('')
                        setQnChapterId('')
                        setQnTopicId('')
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Subject (Optional)</label>
                    <SelectDropdown
                      size="sm"
                      searchable
                      value={qnSubjectId}
                      placeholder="All Subjects"
                      options={[
                        { value: '', label: 'All Subjects' },
                        ...subjects
                          .filter((s) => !qnGradeId || s.gradeIds.includes(qnGradeId))
                          .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` })),
                      ]}
                      onChange={(v) => {
                        setQnSubjectId(v)
                        setQnChapterId('')
                        setQnTopicId('')
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Chapter (Optional)</label>
                    <SelectDropdown
                      size="sm"
                      value={qnChapterId}
                      placeholder="Any Chapter"
                      options={[
                        { value: '', label: 'Any Chapter' },
                        ...chapters
                          .filter((c) => (!qnGradeId || c.gradeId === qnGradeId) && (!qnSubjectId || c.subjectId === qnSubjectId))
                          .map((c) => ({ value: c.id, label: c.title })),
                      ]}
                      onChange={(v) => {
                        setQnChapterId(v)
                        setQnTopicId('')
                      }}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Topic (Optional)</label>
                    <SelectDropdown
                      size="sm"
                      value={qnTopicId}
                      placeholder="Any Topic"
                      options={[
                        { value: '', label: 'Any Topic' },
                        ...(chapters.find((c) => c.id === qnChapterId)?.topics ?? []).map((t) => ({
                          value: t.id,
                          label: t.title,
                        })),
                      ]}
                      onChange={setQnTopicId}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Answer Type</label>
                  <SelectDropdown
                    size="sm"
                    value={qnType}
                    options={[
                      { value: 'SINGLE_CHOICE', label: 'Radio Button (Single Choice)' },
                      { value: 'MULTI_CHOICE', label: 'Multi Selection (Checkboxes)' },
                      { value: 'TEXT', label: 'Text Box (Short Answer)' },
                    ]}
                    onChange={(v) => setQnType(v as 'SINGLE_CHOICE' | 'MULTI_CHOICE' | 'TEXT')}
                  />
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Question Stem *</label>
                  <textarea
                    rows={2}
                    value={qnStem}
                    onChange={(e) => {
                      setQnStem(e.target.value)
                      setQnErrors((prev) => ({ ...prev, qnStem: '' }))
                    }}
                    placeholder="Enter question prompt…"
                    className={`w-full rounded-lg border p-2.5 outline-none focus:border-[#0B7A75] ${qnErrors.qnStem ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                  />
                  {qnErrors.qnStem && <p className="mt-1 text-[11px] font-medium text-rose-600">{qnErrors.qnStem}</p>}
                </div>

                {qnType === 'TEXT' ? (
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Expected Answer (Optional)</label>
                    <input
                      value={qnExpectedAnswer}
                      onChange={(e) => setQnExpectedAnswer(e.target.value)}
                      placeholder="Expected short answer (case-insensitive match)…"
                      className="h-9 w-full rounded-lg border border-slate-200 px-3"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {qnOptions.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        {qnType === 'MULTI_CHOICE' ? (
                          <input
                            type="checkbox"
                            checked={qnCorrectIndices.includes(optIdx)}
                            onChange={(e) =>
                              setQnCorrectIndices((prev) =>
                                e.target.checked ? [...prev, optIdx] : prev.filter((x) => x !== optIdx),
                              )
                            }
                            title="Mark as correct option"
                          />
                        ) : (
                          <input
                            type="radio"
                            name="qn-correct"
                            checked={qnCorrectIndex === optIdx}
                            onChange={() => setQnCorrectIndex(optIdx)}
                            title="Mark as correct answer"
                          />
                        )}
                        <input
                          value={opt}
                          onChange={(e) => {
                            setQnOptions((prev) => {
                              const next = [...prev] as [string, string, string, string]
                              next[optIdx] = e.target.value
                              return next
                            })
                            setQnErrors((prev) => ({ ...prev, qnOptions: '' }))
                          }}
                          placeholder={`Option ${optIdx + 1}`}
                          className="h-8 flex-1 rounded-lg border border-slate-200 px-2.5"
                        />
                      </div>
                    ))}
                    {qnErrors.qnOptions && (
                      <p className="sm:col-span-2 text-[11px] font-medium text-rose-600">{qnErrors.qnOptions}</p>
                    )}
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Explanation (Optional)</label>
                  <input
                    value={qnExplanation}
                    onChange={(e) => setQnExplanation(e.target.value)}
                    placeholder="Shown to students after attempting"
                    className="h-9 w-full rounded-lg border border-slate-200 px-3"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button type="button" onClick={() => setQuestionModalOpen(false)} className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingQuestion}
                  className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                >
                  {savingQuestion ? 'Saving…' : editingQuestionId ? 'Update Question' : 'Save Question'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Create Assignment Modal */}
      {hwModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <form noValidate onSubmit={handleSaveHw} className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h3 className="text-sm font-bold text-slate-900">Create New Homework Assignment</h3>
                <button type="button" onClick={() => setHwModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 p-5 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Course / Grade *</label>
                    <SelectDropdown
                      size="sm"
                      value={hwGradeId}
                      options={grades.map((g) => ({ value: g.id, label: g.name }))}
                      onChange={(v) => {
                        setHwGradeId(v)
                        setHwSubjectId('')
                        setHwChapterId('')
                        setHwErrors((prev) => ({ ...prev, hwGradeId: '' }))
                      }}
                    />
                    {hwErrors.hwGradeId && <p className="mt-1 text-[11px] font-medium text-rose-600">{hwErrors.hwGradeId}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Subject *</label>
                    <SelectDropdown
                      size="sm"
                      searchable
                      value={hwSubjectId}
                      options={subjects
                        .filter((s) => !hwGradeId || s.gradeIds.includes(hwGradeId))
                        .map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
                      onChange={(v) => {
                        setHwSubjectId(v)
                        setHwChapterId('')
                        setHwErrors((prev) => ({ ...prev, hwSubjectId: '' }))
                      }}
                    />
                    {hwErrors.hwSubjectId && <p className="mt-1 text-[11px] font-medium text-rose-600">{hwErrors.hwSubjectId}</p>}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Chapter (Optional)</label>
                  <SelectDropdown
                    size="sm"
                    value={hwChapterId}
                    placeholder="Whole Subject"
                    options={[
                      { value: '', label: 'Whole Subject' },
                      ...chapters
                        .filter((c) => (!hwGradeId || c.gradeId === hwGradeId) && (!hwSubjectId || c.subjectId === hwSubjectId))
                        .map((c) => ({ value: c.id, label: c.title })),
                    ]}
                    onChange={(v) => {
                      setHwChapterId(v)
                      setHwErrors((prev) => ({ ...prev, hwChapterId: '' }))
                    }}
                  />
                  {hwErrors.hwChapterId && <p className="mt-1 text-[11px] font-medium text-rose-600">{hwErrors.hwChapterId}</p>}
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Assignment Title *</label>
                  <input
                    value={hwTitle}
                    onChange={(e) => {
                      setHwTitle(e.target.value)
                      setHwErrors((prev) => ({ ...prev, hwTitle: '' }))
                    }}
                    placeholder="e.g., Balance 10 Chemical Equations"
                    className={`h-9 w-full rounded-lg border px-3 ${hwErrors.hwTitle ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'}`}
                  />
                  {hwErrors.hwTitle && <p className="mt-1 text-[11px] font-medium text-rose-600">{hwErrors.hwTitle}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Max Marks</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={hwMaxMarks}
                      onChange={(e) => {
                        setHwMaxMarks(Number(e.target.value) || 0)
                        setHwErrors((prev) => ({ ...prev, hwMaxMarks: '' }))
                      }}
                      className={`h-9 w-full rounded-lg border px-3 ${hwErrors.hwMaxMarks ? 'border-rose-400' : 'border-slate-200'}`}
                    />
                    {hwErrors.hwMaxMarks && <p className="mt-1 text-[11px] font-medium text-rose-600">{hwErrors.hwMaxMarks}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">Due Date</label>
                    <input
                      type="date"
                      value={hwDueDate}
                      onChange={(e) => {
                        setHwDueDate(e.target.value)
                        setHwErrors((prev) => ({ ...prev, hwDueDate: '' }))
                      }}
                      className={`h-9 w-full rounded-lg border px-3 ${hwErrors.hwDueDate ? 'border-rose-400' : 'border-slate-200'}`}
                    />
                    {hwErrors.hwDueDate && <p className="mt-1 text-[11px] font-medium text-rose-600">{hwErrors.hwDueDate}</p>}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Instructions</label>
                  <textarea
                    rows={3}
                    value={hwInstructions}
                    onChange={(e) => setHwInstructions(e.target.value)}
                    placeholder="Describe what students need to write or submit…"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
                <button type="button" onClick={() => setHwModalOpen(false)} className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingHw}
                  className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-semibold text-white hover:bg-[#096460] disabled:opacity-60"
                >
                  {savingHw ? 'Publishing…' : 'Publish Assignment'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Evaluate Submissions Modal */}
      {evalTarget &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs">
            <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Submissions — {evalTarget.title}</h3>
                  <p className="text-[11px] text-slate-500">Max Marks: {evalTarget.maxMarks}</p>
                </div>
                <button type="button" onClick={() => setEvalTarget(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 overflow-y-auto p-5 text-xs">
                {submissions.length === 0 ? (
                  <EmptyState title="No Submissions Yet" description="Student submissions will appear here." />
                ) : (
                  submissions.map((sub) => (
                    <div key={sub.id} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-bold text-slate-900">{sub.studentName}</span>
                          {sub.studentEmail && <span className="ml-2 text-slate-500">{sub.studentEmail}</span>}
                        </div>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#0B7A75] ring-1 ring-slate-200">
                          {sub.status}
                        </span>
                      </div>
                      <p className="rounded-lg border border-slate-200 bg-white p-2.5 text-slate-700">{sub.responseText}</p>
                      {sub.attachmentName && (
                        <div className="text-[11px] font-medium text-slate-600">Attachment: {sub.attachmentName}</div>
                      )}
                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="number"
                            min={0}
                            max={evalTarget.maxMarks}
                            value={evalMarks[sub.id] ?? 0}
                            onChange={(e) => setEvalMarks((p) => ({ ...p, [sub.id]: Number(e.target.value) || 0 }))}
                            className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2"
                          />
                          <input
                            value={evalFeedback[sub.id] ?? ''}
                            onChange={(e) => setEvalFeedback((p) => ({ ...p, [sub.id]: e.target.value }))}
                            placeholder="Teacher feedback…"
                            className="h-8 flex-1 rounded-lg border border-slate-200 bg-white px-2.5"
                          />
                          <button
                            type="button"
                            disabled={evaluatingId === sub.id}
                            onClick={async () => {
                              setEvaluatingId(sub.id)
                              try {
                                await evaluateSubmissionApi(sub.id, {
                                  marksAwarded: evalMarks[sub.id] ?? 0,
                                  feedback: evalFeedback[sub.id] || undefined,
                                  status: 'EVALUATED',
                                })
                                notify('Submission evaluated')
                                await openSubmissionsModal(evalTarget)
                              } catch (err) {
                                notify(err instanceof Error ? err.message : 'Evaluation failed')
                              } finally {
                                setEvaluatingId(null)
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0B7A75] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#096460]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Grade
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}

      <ModuleLogDrawer open={logsOpen} onClose={() => setLogsOpen(false)} />
    </div>
  )
}
