import * as React from 'npm:react@18.3.1'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  subject?: string
  body?: string
  member_name?: string
  member_id?: string
  sponsor_id?: string
  registration_date?: string
  status?: string
}

const toLines = (value?: string) => String(value ?? '').split(/\r?\n/)

const Email = ({ subject, body, member_name }: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{subject || 'NEWLIFE - Your Member ID Registration Successful'}</Preview>
    <Body style={main}>
      <Container style={container}>
        <div style={header}>
          <Heading style={brand}>NEWLIFE GLOBAL</Heading>
          <Text style={tagline}>Your Growth Is Our Mission</Text>
        </div>
        <div style={accent} />
        <div style={content}>
          {toLines(body).map((line, index) => (
            <Text key={index} style={line.trim() ? paragraph : spacer}>
              {line.trim() ? line : '\u00A0'}
            </Text>
          ))}
        </div>
        <Hr style={hr} />
        <Text style={footer}>
          NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED
          {'\n'}
          Website: https://www.newlifeecom.com
        </Text>
        <Text style={note}>
          This email was sent to {member_name ? `you, ${member_name}` : 'you'} because a NEWLIFE
          Member ID was created. It never contains your password, OTP, PAN or Aadhaar number.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: (data: Props) =>
    data.subject || 'NEWLIFE - Your Member ID Registration Successful',
  displayName: 'Member ID Registration',
  previewData: {
    subject: 'NEWLIFE - Your Member ID Registration Successful',
    body:
      'Dear Jane,\n\nWelcome to NEWLIFE GLOBAL E-COMMERCE PRIVATE LIMITED!\n\n' +
      'Member Details:\nName: Jane\nMember ID: NL000000\nSponsor ID: NL136046200626\n' +
      'Registration Date: 09 Nov 2026\nStatus: Active',
    member_name: 'Jane',
    member_id: 'NL000000',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: 'Arial, Helvetica, sans-serif',
  margin: '0',
  padding: '0',
}

const container = {
  maxWidth: '600px',
  margin: '0 auto',
  padding: '0',
  border: '1px solid #e6e6e6',
  backgroundColor: '#ffffff',
}

const header = {
  backgroundColor: '#0f5132',
  padding: '26px 30px',
}

const brand = {
  margin: '0',
  fontSize: '22px',
  lineHeight: '28px',
  color: '#ffffff',
  letterSpacing: '0.4px',
  fontWeight: '700',
}

const tagline = {
  margin: '6px 0 0',
  fontSize: '12px',
  color: '#cfe6d6',
}

const accent = {
  height: '4px',
  backgroundColor: '#d4a72c',
}

const content = {
  padding: '28px 30px 8px',
}

const paragraph = {
  margin: '0 0 14px',
  fontSize: '14px',
  lineHeight: '22px',
  color: '#1f2937',
  whiteSpace: 'pre-wrap' as const,
}

const spacer = {
  margin: '0 0 8px',
  fontSize: '8px',
  lineHeight: '8px',
  color: '#ffffff',
}

const hr = {
  border: 'none',
  borderTop: '1px solid #e6e6e6',
  margin: '18px 30px 0',
}

const footer = {
  margin: '14px 30px 0',
  fontSize: '12px',
  lineHeight: '18px',
  color: '#0f5132',
  fontWeight: '700',
  whiteSpace: 'pre-wrap' as const,
}

const note = {
  margin: '10px 30px 26px',
  fontSize: '11px',
  lineHeight: '16px',
  color: '#8a8a8a',
}
