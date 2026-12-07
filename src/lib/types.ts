export type Role = "admin" | "teacher" | "student";

export interface User {
  id: string;
  email: string;
  full_name: string;
  is_platform_admin: boolean;
  is_active: boolean;
}

export interface School {
  id: string;
  code: string;
  name: string;
  level: "SMP" | "SMA" | "SMK";
  is_active: boolean;
  role: Role;
}

export interface Capabilities {
  expertise_programs: boolean;
  grade_levels: number[];
}

export interface SessionData {
  user: User;
  schools: School[];
  school: School;
  capabilities: Capabilities;
}

export interface Member {
  full_name: string;
  gender: "male" | "female" | null;
  birth_date: string | null;
  birth_place: string | null;
  phone_number: string | null;
  address: string | null;
  school_id: string;
  user_id: string;
  email: string;
  role: Role;
  membership_active: boolean;
  account_active: boolean;
  revision: number;
}

export interface Year {
  id: string;
  school_id: string;
  year_start: number;
  description: string | null;
  label: string;
  revision: number;
}

export interface Period {
  id: string;
  school_id: string;
  year_start: number;
  semester: number;
  starts_on: string;
  ends_on: string;
  status: string;
  revision: number;
}

export interface Subject {
  id: string;
  school_id: string;
  code: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface ClassRoom {
  id: string;
  school_id: string;
  name: string;
  grade_level: number;
  program_id: string | null;
  revision: number;
}

export interface Program {
  id: string;
  school_id: string;
  code: string;
  name: string;
  description: string | null;
  revision: number;
}

export interface Offering {
  id: string;
  school_id: string;
  period_id: string;
  class_id: string;
  homeroom_teacher_id: string | null;
  room: string | null;
  revision: number;
}

export interface Assignment {
  id: string;
  school_id: string;
  period_id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string;
  is_active: boolean;
}

export interface Group {
  id: string;
  school_id: string;
  period_id: string;
  subject_id: string;
  grade_level: number;
  coordinator_id: string | null;
  revision: number;
}

export interface Student {
  id: string;
  school_id: string;
  user_id: string;
  student_number: string | null;
  nisn: string | null;
  admitted_on: string | null;
  previous_school: string | null;
  graduation_grade: number;
  status: string;
  graduated_on: string | null;
  member: Member;
}

export interface StudentProfile extends Omit<Student, "member"> {
  member?: Member;
}

export interface GroupTeacher {
  id: string;
  full_name: string;
  is_coordinator: boolean;
}

export interface Teacher {
  id: string;
  school_id: string;
  user_id: string;
  employee_number: string | null;
  nip: string | null;
  employment_type: "permanent" | "contract" | "honorary" | null;
  qualification: string | null;
  joined_on: string | null;
  member: Member;
}

export interface SchoolAdmin {
  id: string;
  school_id: string;
  user_id: string;
  member: Member;
}

export interface Enrollment {
  id: string;
  school_id: string;
  student_id: string;
  period_id: string;
  class_id: string;
  state: string;
  revision: number;
  ended_on: string | null;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  school_id: string;
  actor_id: string;
  action: string;
  resource_id: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface Choice {
  key: string;
  text: string;
}

export interface QuestionContent {
  kind: "multiple_choice" | "essay";
  prompt: string;
  options: Choice[];
  correct_option: string | null;
  rubric: string | null;
}

export interface Question {
  id: string;
  school_id: string;
  group_id: string;
  author_id: string;
  content: QuestionContent;
  revision: number;
  status: string;
  review_note: string | null;
}

export interface Module {
  id: string;
  school_id: string;
  group_id: string;
  title: string;
  revision: number;
  published_count: number;
}

export interface ModuleItem {
  question_id: string;
  question_revision: number;
  points: number;
}

export interface ModuleDetail extends Module {
  items: ModuleItem[];
}

export interface Version {
  id: string;
  school_id: string;
  module_id: string;
  group_id: string;
  version: number;
  checksum: string;
  published_by: string;
  published_at: string;
  snapshot?: {
    title: string;
    items: {
      question_id: string;
      question_revision: number;
      points: number;
      content?: QuestionContent;
    }[];
    total_points: number;
  };
}

export interface ClassExam {
  id: string;
  school_id: string;
  period_id: string;
  class_id: string;
  assignment_id: string;
  module_version_id: string;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  state: string;
  revision: number;
  results_released_at: string | null;
  created_by: string;
}

export interface Participant {
  id: string;
  school_id: string;
  exam_id: string;
  student_id: string;
  enrollment_id: string;
  class_id: string;
  period_id: string;
  full_name: string;
  student_number: string | null;
}

export interface StudentResult {
  score: string;
  total_points: number;
  percentage: string;
}

export interface StudentExam {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  results_released_at: string | null;
}

export interface StudentQuestion {
  id: string;
  kind: "multiple_choice" | "essay";
  prompt: string;
  options: Choice[];
  points: number;
}

export interface Attempt {
  id: string;
  school_id: string;
  exam_id: string;
  status: string;
  revision: number;
  started_at: string;
  deadline_at: string;
  submitted_at: string | null;
  submitted_reason: string | null;
  server_time: string;
  result: StudentResult | null;
}

export interface StudentAttempt extends Attempt {
  questions: StudentQuestion[];
  answers: Record<string, string>;
}

export interface TeacherAttempt extends Attempt {
  participant_id: string;
  score: string | null;
  total_points: number;
  pending_essays: number;
}

export interface TeacherAttemptDetail extends TeacherAttempt {
  answers: Record<string, string>;
  grading: Record<string, unknown>;
}

export interface Pagination {
  limit?: number;
  offset?: number;
}

export interface SchoolUser {
  id: string;
  email: string;
  full_name: string;
  is_platform_admin: boolean;
  is_active: boolean;
  role: Role;
  membership_active: boolean;
}

export interface ReportJob {
  id: string;
  school_id: string;
  status: string;
  result: Record<string, unknown> | null;
  created_at: string;
  completed_at: string | null;
}

export interface SubjectStatistics {
  subject_count: number;
  [key: string]: unknown;
}

export type TransitionAction = "continued" | "promoted" | "repeated" | "graduated" | "withdrawn";

export interface TransitionResult {
  previous: Enrollment;
  current: Enrollment | null;
  student: Student;
}

export interface WsTicket {
  ticket: string;
  expires_in: number;
}
