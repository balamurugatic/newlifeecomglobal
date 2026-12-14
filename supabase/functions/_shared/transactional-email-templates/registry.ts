import type { ComponentType, ReactElement } from 'npm:react@18.3.1'
import { template as incomeStatement } from './income-statement.tsx'
import { template as memberIdRegistration } from './member-id-registration.tsx'

export interface TemplateEntry<P = any> {
  component: ComponentType<P>
  subject: string | ((data: P) => string)
  displayName?: string
  previewData?: P
  to?: (data: P) => string
}

export const TEMPLATES: Record<string, TemplateEntry> = {
  'income-statement': incomeStatement,
  'member-id-registration': memberIdRegistration,
}
