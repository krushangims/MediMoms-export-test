// Auto-generated TypeScript interfaces from API schema

export type pregnancy_status = 'not_pregnant' | 'pregnant' | 'postpartum';

export type appointment_type = 'prenatal' | 'postnatal' | 'checkup' | 'consultation';

export type status = 'active' | 'completed' | 'pending' | 'cancelled';

export type plan_type = 'prenatal' | 'postnatal' | 'general';

export type gender = 'male' | 'female' | 'other';

export type document_type = 'ultrasound' | 'lab_report' | 'prescription' | 'other';

export type role = 'doctor' | 'patient' | 'admin';

export type record_type = 'clinical_note' | 'lab_result' | 'imaging' | 'other';

export interface Patient {
  id?: string;
  first_name?: string;
  last_name?: string;
  date_of_birth?: string;
  email?: string;
  pregnancy_status?: any;
}

export interface Appointment {
  id?: string;
  patient_id?: string;
  doctor_id?: string;
  appointment_type?: any;
  date_time?: string;
  status?: any;
}

export interface PregnancyRecord {
  id?: string;
  patient_id?: string;
  gestational_week?: number;
  milestone?: string;
  status?: any;
}

export interface CarePlan {
  id?: string;
  patient_id?: string;
  doctor_id?: string;
  plan_type?: any;
  status?: any;
}

export interface Baby {
  id?: string;
  mother_id?: string;
  first_name?: string;
  date_of_birth?: string;
  gender?: any;
}

export interface Vaccination {
  id?: string;
  baby_id?: string;
  vaccine_name?: string;
  scheduled_date?: string;
  status?: any;
}

export interface GrowthChart {
  id?: string;
  baby_id?: string;
  date?: string;
  weight_kg?: number;
  height_cm?: number;
}

export interface MedicationReminder {
  id?: string;
  user_id?: string;
  medication_name?: string;
  dosage?: string;
  status?: any;
}

export interface Document {
  id?: string;
  patient_id?: string;
  document_type?: any;
  file_url?: string;
  status?: any;
}

export interface Message {
  id?: string;
  sender_id?: string;
  receiver_id?: string;
  sent_at?: string;
  status?: any;
}

export interface Consultation {
  id?: string;
  patient_id?: string;
  doctor_id?: string;
}

export interface FileUpload {
  id?: string;
  user_id?: string;
  file_url?: string;
  file_type?: string;
  status?: any;
}

export interface User {
  id?: string;
  email?: string;
  role?: any;
  first_name?: string;
  last_name?: string;
}

export interface EHRRecord {
  id?: string;
  patient_id?: string;
  record_type?: any;
  summary?: string;
  status?: any;
}

// API Service

export const apiService = {
  auth: {
    login: (data: AuthLogin, params?: Record<string, any>) =>
      api.post<AuthToken>('/api/auth/login', { params }),
    register: (data: AuthRegister, params?: Record<string, any>) =>
      api.post<AuthToken>('/api/auth/register', { params }),
    refresh: (data: AuthRefresh, params?: Record<string, any>) =>
      api.post<AuthToken>('/api/auth/refresh', { params }),
  },
  patients: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedPatients>('/api/patients', { params }),
    create: (data: Patient, params?: Record<string, any>) =>
      api.post<Patient>('/api/patients', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Patient>('/api/patients/{id}', { params }),
    update: (id: string, data: Patient, params?: Record<string, any>) =>
      api.put<Patient>('/api/patients/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/patients/{id}', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<PaginatedEHRRecords>('/api/patients/{id}/records', { params }),
    records: (id: string, data: EHRRecord, params?: Record<string, any>) =>
      api.post<EHRRecord>('/api/patients/{id}/records', { params }),
  },
  records: {
    getById: (id: string, params?: Record<string, any>) =>
      api.get<EHRRecord>('/api/records/{id}', { params }),
    update: (id: string, data: EHRRecord, params?: Record<string, any>) =>
      api.put<EHRRecord>('/api/records/{id}', { params }),
  },
  appointments: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedAppointments>('/api/appointments', { params }),
    create: (data: Appointment, params?: Record<string, any>) =>
      api.post<Appointment>('/api/appointments', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Appointment>('/api/appointments/{id}', { params }),
    update: (id: string, data: Appointment, params?: Record<string, any>) =>
      api.put<Appointment>('/api/appointments/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/appointments/{id}', { params }),
  },
  providers: {
    getById: (id: string, params?: Record<string, any>) =>
      api.get<ProviderAvailability>('/api/providers/{id}/availability', { params }),
  },
  maternity: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedPatients>('/api/maternity/patients', { params }),
    patients: (data: Patient, params?: Record<string, any>) =>
      api.post<Patient>('/api/maternity/patients', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Patient>('/api/maternity/patients/{id}', { params }),
  },
  pregnancy-records: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedPregnancyRecords>('/api/pregnancy-records', { params }),
    create: (data: PregnancyRecord, params?: Record<string, any>) =>
      api.post<PregnancyRecord>('/api/pregnancy-records', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<PregnancyRecord>('/api/pregnancy-records/{id}', { params }),
    update: (id: string, data: PregnancyRecord, params?: Record<string, any>) =>
      api.put<PregnancyRecord>('/api/pregnancy-records/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/pregnancy-records/{id}', { params }),
  },
  care-plans: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedCarePlans>('/api/care-plans', { params }),
    create: (data: CarePlan, params?: Record<string, any>) =>
      api.post<CarePlan>('/api/care-plans', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<CarePlan>('/api/care-plans/{id}', { params }),
    update: (id: string, data: CarePlan, params?: Record<string, any>) =>
      api.put<CarePlan>('/api/care-plans/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/care-plans/{id}', { params }),
  },
  babies: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedBabies>('/api/babies', { params }),
    create: (data: Baby, params?: Record<string, any>) =>
      api.post<Baby>('/api/babies', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Baby>('/api/babies/{id}', { params }),
    update: (id: string, data: Baby, params?: Record<string, any>) =>
      api.put<Baby>('/api/babies/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/babies/{id}', { params }),
  },
  vaccinations: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedVaccinations>('/api/vaccinations', { params }),
    create: (data: Vaccination, params?: Record<string, any>) =>
      api.post<Vaccination>('/api/vaccinations', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Vaccination>('/api/vaccinations/{id}', { params }),
    update: (id: string, data: Vaccination, params?: Record<string, any>) =>
      api.put<Vaccination>('/api/vaccinations/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/vaccinations/{id}', { params }),
  },
  growth-charts: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedGrowthCharts>('/api/growth-charts', { params }),
    create: (data: GrowthChart, params?: Record<string, any>) =>
      api.post<GrowthChart>('/api/growth-charts', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<GrowthChart>('/api/growth-charts/{id}', { params }),
    update: (id: string, data: GrowthChart, params?: Record<string, any>) =>
      api.put<GrowthChart>('/api/growth-charts/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/growth-charts/{id}', { params }),
  },
  medication-reminders: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedMedicationReminders>('/api/medication-reminders', { params }),
    create: (data: MedicationReminder, params?: Record<string, any>) =>
      api.post<MedicationReminder>('/api/medication-reminders', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<MedicationReminder>('/api/medication-reminders/{id}', { params }),
    update: (id: string, data: MedicationReminder, params?: Record<string, any>) =>
      api.put<MedicationReminder>('/api/medication-reminders/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/medication-reminders/{id}', { params }),
  },
  documents: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedDocuments>('/api/documents', { params }),
    create: (data: Document, params?: Record<string, any>) =>
      api.post<Document>('/api/documents', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Document>('/api/documents/{id}', { params }),
    update: (id: string, data: Document, params?: Record<string, any>) =>
      api.put<Document>('/api/documents/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/documents/{id}', { params }),
  },
  messages: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedMessages>('/api/messages', { params }),
    create: (data: Message, params?: Record<string, any>) =>
      api.post<Message>('/api/messages', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Message>('/api/messages/{id}', { params }),
    update: (id: string, data: Message, params?: Record<string, any>) =>
      api.put<Message>('/api/messages/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/messages/{id}', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedConversations>('/api/messages/conversations', { params }),
    read: (id: string, params?: Record<string, any>) =>
      api.post<SuccessResponse>('/api/messages/{id}/read', { params }),
  },
  consultations: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedConsultations>('/api/consultations', { params }),
    create: (data: Consultation, params?: Record<string, any>) =>
      api.post<Consultation>('/api/consultations', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<Consultation>('/api/consultations/{id}', { params }),
    update: (id: string, data: Consultation, params?: Record<string, any>) =>
      api.put<Consultation>('/api/consultations/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/consultations/{id}', { params }),
  },
  uploads: {
    create: (data: FileUpload, params?: Record<string, any>) =>
      api.post<FileUpload>('/api/uploads', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedFileUploads>('/api/uploads', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<FileUpload>('/api/uploads/{id}', { params }),
    delete: (id: string, params?: Record<string, any>) =>
      api.delete<SuccessResponse>('/api/uploads/{id}', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<FileDownload>('/api/uploads/{id}/download', { params }),
  },
  analysis: {
    analyze: (data: AIAnalysisRequest, params?: Record<string, any>) =>
      api.post<AIAnalysis>('/api/analysis/analyze', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<AIAnalysis>('/api/analysis/{id}', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedAIAnalyses>('/api/analysis/history', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<AIAnalysisFeedback>('/api/analysis/{id}/feedback', { params }),
  },
  summary: {
    generate: (data: AISummaryRequest, params?: Record<string, any>) =>
      api.post<AISummary>('/api/summary/generate', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<AISummary>('/api/summary/{id}', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedAISummaries>('/api/summary/history', { params }),
  },
  telehealth: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedTelehealthSessions>('/api/telehealth/sessions', { params }),
    sessions: (data: TelehealthSession, params?: Record<string, any>) =>
      api.post<TelehealthSession>('/api/telehealth/sessions', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<TelehealthSession>('/api/telehealth/sessions/{id}', { params }),
    join: (id: string, params?: Record<string, any>) =>
      api.post<TelehealthSession>('/api/telehealth/sessions/{id}/join', { params }),
    end: (id: string, params?: Record<string, any>) =>
      api.post<SuccessResponse>('/api/telehealth/sessions/{id}/end', { params }),
  },
  portal: {
    list: (params?: Record<string, any>) =>
      api.get<User>('/api/portal/profile', { params }),
    list: (params?: Record<string, any>) =>
      api.get<HealthSummary>('/api/portal/health-summary', { params }),
    list: (params?: Record<string, any>) =>
      api.get<PaginatedDocuments>('/api/portal/documents', { params }),
    messages: (data: Message, params?: Record<string, any>) =>
      api.post<Message>('/api/portal/messages', { params }),
  },
  users: {
    list: (params?: Record<string, any>) =>
      api.get<PaginatedUsers>('/api/users', { params }),
    create: (data: User, params?: Record<string, any>) =>
      api.post<User>('/api/users', { params }),
    getById: (id: string, params?: Record<string, any>) =>
      api.get<User>('/api/users/{id}', { params }),
    update: (id: string, data: User, params?: Record<string, any>) =>
      api.put<User>('/api/users/{id}', { params }),
    update: (id: string, data: UserRoleUpdate, params?: Record<string, any>) =>
      api.put<User>('/api/users/{id}/role', { params }),
  },
};
